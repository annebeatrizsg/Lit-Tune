import { supabase } from './auth.js'

const migrationMarkerKey = 'litTuneCloudSyncUserId'
const loggedInUserKey = 'litTuneUsuarioLogado'
const communityPostsKey = 'litTunePublicacoes'
const appDataKeyPattern =
  /^(litTunePerfil|historiasLitTune|litTuneFavoritos|litTuneHistoriasFavoritas|litTunePlaylists|litTunePlataformas|preferenciasLeitura|tema|progresso-historia-.+|progresso-exemplo-.+)$/
const readingProgressKeyPattern = /^progresso-(historia|exemplo)-.+$/

let activeUserId = null
let storageSyncInstalled = false
let isHydrating = false
let flushPromise = null
const pendingWrites = new Map()

const storage = window.localStorage
const storagePrototype = Object.getPrototypeOf(storage)
const originalSetItem = storagePrototype.setItem
const originalRemoveItem = storagePrototype.removeItem
const originalGetItem = storagePrototype.getItem

function emitSyncError(error) {
  console.error('Erro ao sincronizar dados com o Supabase:', error)
  window.dispatchEvent(
    new CustomEvent('littune:data-sync-error', {
      detail: {
        message:
          'Não foi possível sincronizar uma alteração com o banco. Confira sua conexão e tente sincronizar novamente.',
      },
    }),
  )
}

function emitSyncSuccess() {
  window.dispatchEvent(new Event('littune:data-sync-success'))
}

function emitReadingProgressSyncEvent(eventName) {
  window.dispatchEvent(new Event(`littune:${eventName}`))
}

function queueWrite(key, value) {
  if (!activeUserId || isHydrating || !appDataKeyPattern.test(key)) return

  pendingWrites.set(key, value)
  if (readingProgressKeyPattern.test(key)) {
    emitReadingProgressSyncEvent('reading-progress-syncing')
  }
  flushPendingSync().catch(() => {})
}

async function flushPendingSync() {
  if (!activeUserId) return
  if (flushPromise) return flushPromise

  flushPromise = (async () => {
    while (pendingWrites.size > 0) {
      const [key, value] = pendingWrites.entries().next().value

      const request =
        value === null
          ? supabase
              .from('user_data')
              .delete()
              .eq('user_id', activeUserId)
              .eq('data_key', key)
          : supabase.from('user_data').upsert(
              {
                user_id: activeUserId,
                data_key: key,
                data_value: value,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'user_id,data_key' },
            )
      const { error } = await request

      if (error) {
        emitSyncError(error)
        throw error
      }

      if (pendingWrites.get(key) === value) {
        pendingWrites.delete(key)
        if (value !== null && readingProgressKeyPattern.test(key)) {
          emitReadingProgressSyncEvent('reading-progress-synced')
        }
      }
    }

    emitSyncSuccess()
  })()

  try {
    await flushPromise
  } finally {
    flushPromise = null
  }
}

function installStorageSync() {
  if (storageSyncInstalled) return

  storagePrototype.setItem = function (key, value) {
    originalSetItem.call(this, key, value)
    if (this === storage) queueWrite(String(key), String(value))
  }

  storagePrototype.removeItem = function (key) {
    originalRemoveItem.call(this, key)
    if (this === storage) queueWrite(String(key), null)
  }

  storageSyncInstalled = true
}

function readLocalAppData() {
  const data = {}

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (!key || !appDataKeyPattern.test(key)) continue
    data[key] = originalGetItem.call(storage, key)
  }

  return data
}

function readLegacyCommunityPosts() {
  try {
    const posts = JSON.parse(originalGetItem.call(storage, communityPostsKey) || '[]')
    return Array.isArray(posts)
      ? posts.filter((post) => post && post.nome === 'Você' && post.texto)
      : []
  } catch (error) {
    console.error('Não foi possível ler as publicações locais para migração:', error)
    throw error
  }
}

function getLocalOwnerId() {
  const knownOwnerId = originalGetItem.call(storage, migrationMarkerKey)
  if (knownOwnerId) return knownOwnerId

  try {
    const cachedUser = JSON.parse(originalGetItem.call(storage, loggedInUserKey) || 'null')
    return cachedUser?.id || null
  } catch (error) {
    console.error('Não foi possível identificar a conta dos dados locais:', error)
    throw error
  }
}

async function getStoredUserData(userId) {
  const { data, error } = await supabase
    .from('user_data')
    .select('data_key, data_value')
    .eq('user_id', userId)

  if (error) throw error
  return data
}

async function initializeUserData() {
  if (!supabase) return

  const { data, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError

  const user = data.session?.user
  if (!user) return

  const { data: migration, error: migrationError } = await supabase
    .from('user_data_migrations')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (migrationError) throw migrationError

  if (!migration) {
    const localOwnerId = getLocalOwnerId()
    const canImportLocalData = !localOwnerId || localOwnerId === user.id
    const appData = canImportLocalData ? readLocalAppData() : {}
    const communityPosts = canImportLocalData ? readLegacyCommunityPosts() : []

    const { error: importError } = await supabase.rpc('import_littune_local_data', {
      p_data: appData,
      p_posts: communityPosts,
    })

    if (importError) throw importError
  }

  const rows = await getStoredUserData(user.id)
  const cachedUser = await window.litTuneAuth.getCurrentUser()

  isHydrating = true
  try {
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index)
      if (key && (appDataKeyPattern.test(key) || key === communityPostsKey)) {
        originalRemoveItem.call(storage, key)
      }
    }

    for (const row of rows) {
      originalSetItem.call(storage, row.data_key, row.data_value)
    }

    originalSetItem.call(storage, migrationMarkerKey, user.id)
    originalSetItem.call(storage, loggedInUserKey, JSON.stringify(cachedUser))
  } finally {
    isHydrating = false
  }

  activeUserId = user.id
  installStorageSync()
}

function clearLocalUserData() {
  activeUserId = null
  pendingWrites.clear()

  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index)
    if (key && (appDataKeyPattern.test(key) || key === communityPostsKey)) {
      originalRemoveItem.call(storage, key)
    }
  }

  originalRemoveItem.call(storage, loggedInUserKey)
}

async function requireCurrentUser() {
  if (!supabase) {
    throw new Error('O Supabase não está configurado.')
  }

  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('Entre na sua conta para usar a Comunidade.')
  return data.user
}

async function getCurrentDisplayName() {
  const profile = await window.litTuneAuth.getCurrentUser()

  try {
    const savedProfile = JSON.parse(originalGetItem.call(storage, 'litTunePerfil') || 'null')
    return savedProfile?.nome?.trim() || profile.nome || 'Leitor'
  } catch (error) {
    console.error('Não foi possível ler o nome salvo no perfil:', error)
    return profile.nome || 'Leitor'
  }
}

async function listCommunityPosts() {
  const user = await requireCurrentUser()
  const { data: posts, error: postsError } = await supabase
    .from('community_posts')
    .select('id, author_id, author_name, content, category, created_at')
    .order('created_at', { ascending: false })

  if (postsError) throw postsError
  if (posts.length === 0) return []

  const postIds = posts.map((post) => post.id)
  const [likesResult, commentsResult] = await Promise.all([
    supabase.from('community_likes').select('post_id, user_id').in('post_id', postIds),
    supabase
      .from('community_comments')
      .select('post_id, author_name, content, created_at')
      .in('post_id', postIds)
      .order('created_at'),
  ])

  if (likesResult.error) throw likesResult.error
  if (commentsResult.error) throw commentsResult.error

  return posts.map((post) => {
    const likes = likesResult.data.filter((like) => like.post_id === post.id)
    const comments = commentsResult.data
      .filter((comment) => comment.post_id === post.id)
      .map((comment) => ({
        nome: comment.author_name,
        texto: comment.content,
        data: comment.created_at,
      }))

    return {
      id: post.id,
      authorId: post.author_id,
      nome: post.author_name,
      avatar: post.author_name.charAt(0).toUpperCase(),
      texto: post.content,
      categoria: post.category,
      data: post.created_at,
      curtidas: likes.length,
      curtido: likes.some((like) => like.user_id === user.id),
      comentarios: comments,
    }
  })
}

async function createCommunityPost({ text, category }) {
  const user = await requireCurrentUser()
  const displayName = await getCurrentDisplayName()
  const { error } = await supabase.from('community_posts').insert({
    author_id: user.id,
    author_name: displayName || 'Leitor',
    content: text,
    category,
  })

  if (error) throw error
}

async function toggleCommunityLike({ postId, liked }) {
  const user = await requireCurrentUser()
  const request = liked
    ? supabase
        .from('community_likes')
        .delete()
        .eq('post_id', postId)
        .eq('user_id', user.id)
    : supabase.from('community_likes').insert({
        post_id: postId,
        user_id: user.id,
      })

  const { error } = await request
  if (error) throw error
}

async function addCommunityComment({ postId, text }) {
  const user = await requireCurrentUser()
  const displayName = await getCurrentDisplayName()
  const { error } = await supabase.from('community_comments').insert({
    post_id: postId,
    author_id: user.id,
    author_name: displayName || 'Leitor',
    content: text,
  })

  if (error) throw error
}

window.litTuneData = {
  initializeUserData,
  flushPendingSync,
  clearLocalUserData,
  retryPendingSync: flushPendingSync,
  listCommunityPosts,
  createCommunityPost,
  toggleCommunityLike,
  addCommunityComment,
}

export { initializeUserData }
