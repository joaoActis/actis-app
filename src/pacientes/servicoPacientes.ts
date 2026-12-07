import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { examesPreenchidos } from '../domain/avaliacao/modelos'
import type { DadosAvaliacao } from '../domain/avaliacao/tipos'
import { t } from '../i18n'
import { hoje } from '../lib/datas'
import { db } from '../lib/firebase'
import { VERSAO_CONSENTIMENTO, type DadosPaciente } from './tipos'

export const caminhoPacientes = (cid: string) => `clinicas/${cid}/pacientes`
export const caminhoAvaliacoes = (cid: string, pid: string) => `clinicas/${cid}/pacientes/${pid}/avaliacoes`

function limpar(d: DadosPaciente): DadosPaciente {
  return {
    ...d,
    nome: d.nome.trim(),
    nascimento: d.nascimento || null,
    telefone: d.telefone.trim(),
    email: d.email.trim(),
    ocupacao: d.ocupacao.trim(),
    observacoes: d.observacoes.trim(),
  }
}

export function validarPaciente(d: DadosPaciente): Partial<Record<keyof DadosPaciente, string>> {
  const erros: Partial<Record<keyof DadosPaciente, string>> = {}
  const p = t().pacientes
  if (d.nome.trim().length < 2) erros.nome = p.informeNome
  if (d.nascimento && d.nascimento > hoje()) erros.nascimento = p.dataFutura
  if (d.email.trim() && !/^\S+@\S+\.\S+$/.test(d.email.trim())) erros.email = p.emailInvalido
  return erros
}

export async function criarPaciente(cid: string, uid: string, dados: DadosPaciente): Promise<string> {
  const ref = await addDoc(collection(db, caminhoPacientes(cid)), {
    ...limpar(dados),
    ativo: true,
    consentimento: { aceito: true, versao: VERSAO_CONSENTIMENTO, registradoEm: serverTimestamp(), registradoPor: uid },
    criadoPor: uid,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  return ref.id
}

export async function atualizarPaciente(cid: string, pid: string, dados: DadosPaciente) {
  await updateDoc(doc(db, caminhoPacientes(cid), pid), { ...limpar(dados), atualizadoEm: serverTimestamp() })
}

export async function definirPacienteAtivo(cid: string, pid: string, ativo: boolean) {
  await updateDoc(doc(db, caminhoPacientes(cid), pid), { ativo, atualizadoEm: serverTimestamp() })
}

export async function salvarAvaliacao(cid: string, pid: string, uid: string, bruto: DadosAvaliacao, aid?: string): Promise<string> {
  const dados: DadosAvaliacao = {
    ...bruto,
    examesComplementares: examesPreenchidos(bruto.examesComplementares),
    diagnostico: bruto.diagnostico?.trim() ?? '',
    sugestoes: bruto.sugestoes?.trim() ?? '',
  }
  if (aid) {
    await updateDoc(doc(db, caminhoAvaliacoes(cid, pid), aid), { ...dados, atualizadoEm: serverTimestamp() })
    return aid
  }
  const ref = doc(collection(db, caminhoAvaliacoes(cid, pid)))
  await setDoc(ref, { ...dados, criadoPor: uid, criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() })
  return ref.id
}

export async function excluirAvaliacao(cid: string, pid: string, aid: string) {
  await deleteDoc(doc(db, caminhoAvaliacoes(cid, pid), aid))
}
