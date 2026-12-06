import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { t, type Dicionario } from '../i18n'
import { auth } from '../lib/firebase'

export async function entrarComGoogle() {
  const provedor = new GoogleAuthProvider()
  provedor.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(auth, provedor)
}

export async function entrarComEmail(email: string, senha: string) {
  await signInWithEmailAndPassword(auth, email, senha)
}

export async function criarContaComEmail(nome: string, email: string, senha: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, senha)
  await updateProfile(user, { displayName: nome })
}

export async function recuperarSenha(email: string) {
  await sendPasswordResetEmail(auth, email)
}

export async function sair() {
  await signOut(auth)
}

const MENSAGENS: Record<string, keyof Dicionario['comum']['auth']> = {
  'auth/invalid-credential': 'credenciais',
  'auth/wrong-password': 'credenciais',
  'auth/user-not-found': 'credenciais',
  'auth/invalid-email': 'emailInvalido',
  'auth/email-already-in-use': 'emailEmUso',
  'auth/weak-password': 'senhaFraca',
  'auth/too-many-requests': 'muitasTentativas',
  'auth/network-request-failed': 'semConexao',
  'auth/popup-blocked': 'popupBloqueado',
  'auth/account-exists-with-different-credential': 'outroMetodo',
}

/** Mensagem no idioma atual, ou null quando não há o que mostrar (ex.: usuário fechou a janela). */
export function mensagemDeErro(erro: unknown): string | null {
  const c = t().comum
  if (erro instanceof FirebaseError) {
    if (erro.code === 'auth/popup-closed-by-user' || erro.code === 'auth/cancelled-popup-request') return null
    if (erro.code === 'permission-denied') return c.semPermissao
    const chave = MENSAGENS[erro.code]
    return chave ? c.auth[chave] : c.erroGenerico
  }
  return c.erroGenerico
}
