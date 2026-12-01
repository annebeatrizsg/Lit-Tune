import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const isConfigured = Boolean(supabaseUrl && supabaseAnonKey)
export const supabase = isConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null
let lastAuthEvent = null

if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    lastAuthEvent = event
  })
}

function getClient() {
  if (!supabase) {
    throw new Error(
      'O Supabase não está configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.',
    )
  }

  return supabase
}

async function getCurrentUser() {
  const client = getClient()
  const { data, error } = await client.auth.getUser()

  if (error) throw error
  if (!data.user) return null

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('display_name')
    .eq('id', data.user.id)
    .maybeSingle()

  if (profileError) throw profileError

  return {
    id: data.user.id,
    nome:
      profile?.display_name ||
      data.user.user_metadata?.name ||
      data.user.email?.split('@')[0] ||
      '',
    email: data.user.email,
  }
}

function getAuthErrorMessage(error) {
  if (!isConfigured) {
    return 'O servidor de autenticação ainda não foi configurado.'
  }

  const code = error?.code

  if (code === 'invalid_credentials') {
    return 'E-mail ou senha incorretos.'
  }
  if (code === 'email_not_confirmed') {
    return 'Confirme seu e-mail antes de entrar.'
  }
  if (code === 'user_already_exists' || code === 'email_exists') {
    return 'Esse e-mail já está cadastrado.'
  }
  if (code === 'weak_password') {
    return 'A senha não atende aos requisitos de segurança.'
  }
  if (code === 'over_email_send_rate_limit') {
    return 'Muitas tentativas. Aguarde um pouco e tente novamente.'
  }
  if (error?.message?.toLowerCase().includes('fetch')) {
    return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
  }

  return error?.message || 'Não foi possível concluir a operação. Tente novamente.'
}

window.litTuneAuth = {
  isConfigured,
  getCurrentUser,
  getAuthErrorMessage,
  signUp({ name, email, password }) {
    return getClient().auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${window.location.origin}/login.html`,
      },
    })
  },
  signIn({ email, password }) {
    return getClient().auth.signInWithPassword({ email, password })
  },
  requestPasswordReset(email) {
    return getClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login.html`,
    })
  },
  updatePassword(password) {
    return getClient().auth.updateUser({ password })
  },
  onAuthStateChange(callback) {
    return getClient().auth.onAuthStateChange(callback)
  },
  isPasswordRecovery() {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    return lastAuthEvent === 'PASSWORD_RECOVERY' || hash.get('type') === 'recovery'
  },
  async signOut() {
    if (window.litTuneData) {
      await window.litTuneData.flushPendingSync()
    }

    const { error } = await getClient().auth.signOut()
    if (error) throw error

    if (window.litTuneData) {
      window.litTuneData.clearLocalUserData()
    }
  },
}
