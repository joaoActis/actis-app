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

const MENSAGENS: Record<string, string> = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/email-already-in-use': 'Já existe uma conta com este e-mail. Tente entrar.',
  'auth/weak-password': 'A senha precisa ter pelo menos 8 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups e tente de novo.',
  'auth/account-exists-with-different-credential': 'Este e-mail já está cadastrado com outro método de login.',
}

/** Retorna mensagem em português, ou null quando não há o que mostrar (ex.: usuário fechou a janela). */
export function mensagemDeErro(erro: unknown): string | null {
  if (erro instanceof FirebaseError) {
    if (erro.code === 'auth/popup-closed-by-user' || erro.code === 'auth/cancelled-popup-request') return null
    if (erro.code === 'permission-denied') return 'Você não tem permissão para esta ação.'
    return MENSAGENS[erro.code] ?? 'Algo deu errado. Tente novamente.'
  }
  return 'Algo deu errado. Tente novamente.'
}
