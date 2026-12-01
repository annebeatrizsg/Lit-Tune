import { createRoot } from 'react-dom/client'
import './auth.js'
import { initializeUserData } from './dataSync.js'
import './index.css'
import App from './App.jsx'

const root = createRoot(document.getElementById('root'))

async function startLitTune() {
  try {
    await initializeUserData()
    root.render(<App />)
  } catch (error) {
    console.error('Não foi possível carregar os dados sincronizados:', error)
    root.render(
      <main className="legacy-error" role="alert">
        <p>
          Não foi possível carregar os dados da conta. Verifique a conexão e se
          o esquema atualizado do Supabase foi executado.
        </p>
        <button type="button" onClick={startLitTune}>
          Tentar novamente
        </button>
      </main>,
    )
  }
}

startLitTune()
