import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import type { ItemPrescricao, Planejamento, SessaoAgenda, StatusSessao } from '../domain/agenda/tipos'
import { db } from '../lib/firebase'

export const caminhoSessoes = (cid: string) => `clinicas/${cid}/sessoes`
export const caminhoPlanejamento = (cid: string, pid: string) => `clinicas/${cid}/pacientes/${pid}/planejamento/atual`

export interface NovaSessao {
  pacienteId: string
  pacienteNome: string
  fisioId: string
  duracaoMin: number
}

function base(n: NovaSessao, inicio: string, criadoPor: string) {
  return {
    pacienteId: n.pacienteId,
    pacienteNome: n.pacienteNome,
    fisioId: n.fisioId,
    inicio,
    duracaoMin: n.duracaoMin,
    status: 'agendada' as StatusSessao,
    evolucaoTexto: '',
    prescricao: [] as ItemPrescricao[],
    dorAntes: null,
    dorDepois: null,
    pse: null,
    criadoPor,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  }
}

/** Agenda uma ou várias sessões (série) numa única gravação. */
export async function agendarSessoes(cid: string, uid: string, n: NovaSessao, inicios: string[]): Promise<string[]> {
  const lote = writeBatch(db)
  const ids: string[] = []
  for (const inicio of inicios) {
    const ref = doc(collection(db, caminhoSessoes(cid)))
    lote.set(ref, base(n, inicio, uid))
    ids.push(ref.id)
  }
  await lote.commit()
  return ids
}

export type AlteracaoSessao = Partial<Pick<SessaoAgenda, 'status' | 'evolucaoTexto' | 'prescricao' | 'dorAntes' | 'dorDepois' | 'pse' | 'inicio' | 'duracaoMin'>>

export async function atualizarSessao(cid: string, sid: string, alteracao: AlteracaoSessao) {
  await updateDoc(doc(db, caminhoSessoes(cid), sid), { ...alteracao, atualizadoEm: serverTimestamp() })
}

/** Remarca: a sessão original fica como "remarcada" e uma nova é criada no novo horário. */
export async function remarcarSessao(cid: string, uid: string, sessao: SessaoAgenda, novoInicio: string): Promise<string> {
  const lote = writeBatch(db)
  const nova = doc(collection(db, caminhoSessoes(cid)))
  lote.set(nova, { ...base(sessao, novoInicio, uid), remarcadaDeId: sessao.id, ...(sessao.pacoteId ? { pacoteId: sessao.pacoteId } : {}) })
  lote.update(doc(db, caminhoSessoes(cid), sessao.id), { status: 'remarcada', remarcadaParaId: nova.id, atualizadoEm: serverTimestamp() })
  await lote.commit()
  return nova.id
}

export async function excluirSessao(cid: string, sid: string) {
  await deleteDoc(doc(db, caminhoSessoes(cid), sid))
}

export async function salvarPlanejamento(cid: string, pid: string, uid: string, p: Planejamento) {
  await setDoc(doc(db, caminhoPlanejamento(cid, pid)), { ...p, atualizadoPor: uid, atualizadoEm: serverTimestamp() })
}
