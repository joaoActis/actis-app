// Cadastro da equipe pela dona/o dono da clínica.
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut, updateProfile } from 'firebase/auth'
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { app, db, EM_SIMULACAO } from '../lib/firebase'
import type { Papel } from './tipos'

export interface DadosMembro {
  nome: string
  papel: Exclude<Papel, 'dono'>
  registro: string
  comissaoPct: number
}

export class EmailEmUso extends Error {}

/**
 * Cria a conta de acesso do novo membro sem desconectar quem está cadastrando:
 * a conta nasce numa instância separada do Firebase, que é fechada logo depois.
 * Em seguida grava o membro e o perfil dele (que aponta para a clínica) numa única gravação.
 */
export async function adicionarMembro(clinicaId: string, dados: DadosMembro, email: string, senha: string): Promise<string> {
  const auxiliar = initializeApp(app.options, `cadastro-equipe-${Date.now()}`)
  const authAux = getAuth(auxiliar)
  if (EM_SIMULACAO) connectAuthEmulator(authAux, 'http://127.0.0.1:9099', { disableWarnings: true })
  const emailLimpo = email.trim().toLowerCase()
  let uid: string
  try {
    const cred = await createUserWithEmailAndPassword(authAux, emailLimpo, senha)
    uid = cred.user.uid
    await updateProfile(cred.user, { displayName: dados.nome.trim() })
    await signOut(authAux)
  } catch (e) {
    if ((e as { code?: string }).code === 'auth/email-already-in-use') throw new EmailEmUso()
    throw e
  } finally {
    await deleteApp(auxiliar)
  }

  const lote = writeBatch(db)
  lote.set(doc(db, 'clinicas', clinicaId, 'membros', uid), {
    papel: dados.papel,
    nome: dados.nome.trim(),
    email: emailLimpo,
    registro: dados.registro.trim(),
    comissaoPct: dados.comissaoPct,
    ativo: true,
    criadoEm: serverTimestamp(),
  })
  lote.set(doc(db, 'usuarios', uid), { clinicaId, nome: dados.nome.trim(), email: emailLimpo, criadoEm: serverTimestamp() })
  await lote.commit()
  return uid
}

/** Edita um membro. Para o dono, a função não muda (as regras do banco garantem). */
export async function editarMembro(clinicaId: string, uid: string, dados: { nome: string; papel: Papel; registro: string; comissaoPct: number }) {
  await updateDoc(doc(db, 'clinicas', clinicaId, 'membros', uid), {
    nome: dados.nome.trim(),
    papel: dados.papel,
    registro: dados.registro.trim(),
    comissaoPct: dados.comissaoPct,
  })
}

/** Remover = tirar o acesso. O histórico (sessões, comissões) continua ligado à pessoa. */
export async function definirAcesso(clinicaId: string, uid: string, ativo: boolean) {
  await updateDoc(doc(db, 'clinicas', clinicaId, 'membros', uid), { ativo })
}
