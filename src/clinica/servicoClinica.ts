import type { User } from 'firebase/auth'
import { collection, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { t } from '../i18n'
import { db, storage } from '../lib/firebase'
import type { DadosClinicaEditaveis } from './tipos'

export const TIPOS_LOGO = ['image/png', 'image/jpeg', 'image/webp']
export const TAMANHO_MAX_LOGO = 2 * 1024 * 1024

/** Cria a clínica, o usuário como "dono" e o vínculo do usuário, numa única gravação. */
export async function criarClinica(usuario: User, dados: DadosClinicaEditaveis): Promise<string> {
  const refClinica = doc(collection(db, 'clinicas'))
  const nome = usuario.displayName?.trim() || dados.nome
  const email = usuario.email ?? ''
  const lote = writeBatch(db)
  lote.set(refClinica, {
    nome: dados.nome.trim(),
    donoUid: usuario.uid,
    corDestaque: dados.corDestaque,
    diaFechamento: dados.diaFechamento,
    logoUrl: null,
    plano: 'essencial',
    criadoEm: serverTimestamp(),
  })
  lote.set(doc(db, 'clinicas', refClinica.id, 'membros', usuario.uid), {
    papel: 'dono',
    nome,
    email,
    ativo: true,
    criadoEm: serverTimestamp(),
  })
  lote.set(doc(db, 'usuarios', usuario.uid), {
    clinicaId: refClinica.id,
    nome,
    email,
    criadoEm: serverTimestamp(),
  })
  await lote.commit()
  return refClinica.id
}

export async function atualizarClinica(clinicaId: string, dados: DadosClinicaEditaveis) {
  await updateDoc(doc(db, 'clinicas', clinicaId), {
    nome: dados.nome.trim(),
    corDestaque: dados.corDestaque,
    diaFechamento: dados.diaFechamento,
  })
}

export function validarArquivoLogo(arquivo: File): string | null {
  const a = t().paginas.ajustes
  if (!TIPOS_LOGO.includes(arquivo.type)) return a.logoTipoInvalido
  if (arquivo.size >= TAMANHO_MAX_LOGO) return a.logoGrande
  return null
}

export async function enviarLogo(clinicaId: string, arquivo: File) {
  const erro = validarArquivoLogo(arquivo)
  if (erro) throw new Error(erro)
  const destino = ref(storage, `clinicas/${clinicaId}/logo/logo`)
  await uploadBytes(destino, arquivo, { contentType: arquivo.type, cacheControl: 'public,max-age=300' })
  const url = await getDownloadURL(destino)
  await updateDoc(doc(db, 'clinicas', clinicaId), { logoUrl: url })
}

export async function removerLogo(clinicaId: string) {
  await updateDoc(doc(db, 'clinicas', clinicaId), { logoUrl: null })
}

/** Comissão de um membro da equipe (só a dona/o dono altera). */
export async function definirComissao(clinicaId: string, uid: string, comissaoPct: number) {
  await updateDoc(doc(db, 'clinicas', clinicaId, 'membros', uid), { comissaoPct })
}
