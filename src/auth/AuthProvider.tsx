import { onAuthStateChanged, type User } from 'firebase/auth'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { auth } from '../lib/firebase'

interface EstadoAuth {
  carregando: boolean
  usuario: User | null
}

const AuthContext = createContext<EstadoAuth>({ carregando: true, usuario: null })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoAuth>({ carregando: true, usuario: null })
  useEffect(() => onAuthStateChanged(auth, (usuario) => setEstado({ carregando: false, usuario })), [])
  return <AuthContext.Provider value={estado}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

/** Usuário logado (usar apenas dentro de telas protegidas). */
export function useUsuario(): User {
  const { usuario } = useAuth()
  if (!usuario) throw new Error('useUsuario chamado sem usuário logado')
  return usuario
}
