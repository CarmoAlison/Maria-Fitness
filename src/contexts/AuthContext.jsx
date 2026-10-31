import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { isValidCpf, onlyDigits } from '../lib/cpf'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recovery, setRecovery] = useState(false)

  const loadProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null)
      return
    }
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
    setProfile(data)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await loadProfile(data.session?.user.id)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(newSession)
      // evita chamar o Supabase dentro do callback (recomendação da lib)
      setTimeout(() => loadProfile(newSession?.user.id), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  async function emailFromCpf(cpf) {
    if (!isValidCpf(cpf)) throw new Error('CPF inválido.')
    const { data, error } = await supabase.rpc('email_por_cpf', { p_cpf: onlyDigits(cpf) })
    if (error) throw error
    if (!data) throw new Error('CPF não cadastrado.')
    return data
  }

  async function signInWithCpf(cpf, password) {
    const email = await emailFromCpf(cpf)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error('CPF ou senha incorretos.')
  }

  async function sendPasswordReset(cpf) {
    const email = await emailFromCpf(cpf)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    })
    if (error) throw error
    return email
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    recovery,
    setRecovery,
    refreshProfile: () => loadProfile(session?.user.id),
    signInWithCpf,
    sendPasswordReset,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
