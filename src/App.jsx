import { useEffect, useState } from 'react'
import './App.css'

const pages = new Set([
  'cadastro.html',
  'comunidade.html',
  'escrever.html',
  'explorar.html',
  'index.html',
  'leitura.html',
  'login.html',
  'musica.html',
  'perfil.html',
  'tds-historias.html',
])

function LegacyPage({ page }) {
  const [scriptError, setScriptError] = useState('')

  useEffect(() => {
    let cancelled = false
    const activeScripts = []

    async function runScripts() {
      try {
        for (const scriptInfo of page.scripts) {
          if (cancelled) return

          const script = document.createElement('script')
          for (const [name, value] of Object.entries(scriptInfo.attributes)) {
            script.setAttribute(name, value)
          }

          if (scriptInfo.src) {
            script.src = scriptInfo.src.startsWith('http')
              ? scriptInfo.src
              : `/legacy/${scriptInfo.src}`
            await new Promise((resolve, reject) => {
              script.onload = resolve
              script.onerror = () => {
                if (scriptInfo.src.startsWith('http')) {
                  console.error(`Could not load external script: ${script.src}`)
                  resolve()
                } else {
                  reject(new Error(`Não foi possível carregar ${script.src}`))
                }
              }
              document.body.appendChild(script)
              activeScripts.push(script)
            })
          } else {
            script.textContent = scriptInfo.content
            document.body.appendChild(script)
            activeScripts.push(script)
          }
        }
      } catch (error) {
        if (!cancelled) {
          setScriptError(error.message)
        }
      }
    }

    runScripts()

    return () => {
      cancelled = true
      activeScripts.forEach((script) => script.remove())
    }
  }, [page])

  return (
    <>
      {scriptError && (
        <p className="legacy-error" role="alert">
          {scriptError}
        </p>
      )}
      <div dangerouslySetInnerHTML={{ __html: page.markup }} />
    </>
  )
}

function App() {
  const requestedPage = window.location.pathname.split('/').pop() || 'index.html'
  const pageName = requestedPage === '/' ? 'index.html' : requestedPage
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  const [syncError, setSyncError] = useState('')
  const [readingProgressStatus, setReadingProgressStatus] = useState('')

  useEffect(() => {
    function handleSyncError(event) {
      setSyncError(event.detail?.message || 'Não foi possível sincronizar seus dados.')
      setReadingProgressStatus('')
    }

    function handleSyncSuccess() {
      setSyncError('')
    }

    function handleReadingProgressSyncing() {
      setReadingProgressStatus('')
    }

    function handleReadingProgressSynced() {
      setReadingProgressStatus('Progresso de leitura sincronizado com sua conta.')
    }

    window.addEventListener('littune:data-sync-error', handleSyncError)
    window.addEventListener('littune:data-sync-success', handleSyncSuccess)
    window.addEventListener(
      'littune:reading-progress-syncing',
      handleReadingProgressSyncing,
    )
    window.addEventListener(
      'littune:reading-progress-synced',
      handleReadingProgressSynced,
    )

    return () => {
      window.removeEventListener('littune:data-sync-error', handleSyncError)
      window.removeEventListener('littune:data-sync-success', handleSyncSuccess)
      window.removeEventListener(
        'littune:reading-progress-syncing',
        handleReadingProgressSyncing,
      )
      window.removeEventListener(
        'littune:reading-progress-synced',
        handleReadingProgressSynced,
      )
    }
  }, [])

  useEffect(() => {
    if (!readingProgressStatus) return undefined

    const timeout = window.setTimeout(() => setReadingProgressStatus(''), 5000)
    return () => window.clearTimeout(timeout)
  }, [readingProgressStatus])

  useEffect(() => {
    if (!pages.has(pageName)) return

    let cancelled = false
    const previousTitle = document.title
    const previousBodyClass = document.body.className
    const stylesheetLinks = []

    async function loadPage() {
      try {
        const response = await fetch(`/legacy/${pageName}`)
        if (!response.ok) {
          throw new Error(`Não foi possível carregar a página (${response.status}).`)
        }

        const source = await response.text()
        const parsed = new DOMParser().parseFromString(source, 'text/html')
        const stylesheets = Array.from(
          parsed.querySelectorAll('link[rel="stylesheet"]'),
        )
        const scripts = Array.from(parsed.querySelectorAll('script')).map(
          (script) => ({
            src: script.getAttribute('src'),
            content: script.textContent,
            attributes: Array.from(script.attributes).reduce(
              (result, attribute) => {
                if (attribute.name !== 'src') {
                  result[attribute.name] = attribute.value
                }
                return result
              },
              {},
            ),
          }),
        )
        parsed.querySelectorAll('script').forEach((script) => script.remove())

        if (cancelled) return

        document.title = parsed.title || 'LitTune'

        const stylesheetLoads = []
        for (const stylesheet of stylesheets) {
          const href = stylesheet.getAttribute('href')
          if (!href || href.startsWith('http')) continue

          const link = document.createElement('link')
          link.rel = 'stylesheet'
          link.href = `/legacy/${href}`
          link.dataset.legacyStylesheet = 'true'
          stylesheetLoads.push(
            new Promise((resolve, reject) => {
              link.onload = resolve
              link.onerror = () => {
                reject(new Error(`Não foi possível carregar o estilo ${href}`))
              }
            }),
          )
          document.head.appendChild(link)
          stylesheetLinks.push(link)
        }

        await Promise.all(stylesheetLoads)
        if (cancelled) return

        document.body.className = parsed.body.className
        setPage({ markup: parsed.body.innerHTML, scripts })
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message)
        }
      }
    }

    loadPage()

    return () => {
      cancelled = true
      document.title = previousTitle
      document.body.className = previousBodyClass
      stylesheetLinks.forEach((link) => link.remove())
    }
  }, [pageName])

  if (!pages.has(pageName)) {
    return <main className="legacy-error" role="alert">Página não encontrada.</main>
  }

  if (error) {
    return <main className="legacy-error" role="alert">{error}</main>
  }

  if (!page) {
    return <main className="legacy-loading">Carregando LitTune...</main>
  }

  return (
    <>
      {syncError && (
        <div className="legacy-error" role="alert">
          <p>{syncError}</p>
          <button
            type="button"
            onClick={() => {
              window.litTuneData.retryPendingSync().catch((syncError) => {
                setSyncError(syncError.message)
              })
            }}
          >
            Tentar sincronizar novamente
          </button>
        </div>
      )}
      {readingProgressStatus && (
        <p className="legacy-sync-status" role="status" aria-live="polite" aria-atomic="true">
          {readingProgressStatus}
        </p>
      )}
      <LegacyPage key={pageName} page={page} />
    </>
  )
}

export default App
