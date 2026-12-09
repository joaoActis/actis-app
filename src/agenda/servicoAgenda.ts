import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import type { Prescricao } from '../domain/agenda/prescricao'
import type { ItemPrescricao, Planejamento, SessaoAgenda, StatusSessao } from '../domain/agenda/tipos'
import { db } from '../lib/firebase'

export const caminhoSessoes = (cid: string) => `clinicas/${cid}/sessoes`
export const caminhoPlanejamento = (cid: string, pid: string) => `clinicas/${cid}/pacientes/${pid}/planejamento/atual`

export interface NovaSessao {
  pacienteId: string
  pacienteNome: string
  fisioId: string
  duracaoMin: number
  /** Pacote ao qual as sessões pertencem; nulo = avulsa. */
  pacoteId: string | null
  /** Comissão do fisio no momento do agendamento (0–100). */
  comissaoPct: number
}

function base(n: NovaSessao, inicio: string, criadoPor: string, valorSessaoCentavos: number) {
  return {
    pacienteId: n.pacienteId,
    pacienteNome: n.pacienteNome,
    fisioId: n.fisioId,
    inicio,
    duracaoMin: n.duracaoMin,
    pacoteId: n.pacoteId,
    valorSessaoCentavos,
    comissaoPct: n.comissaoPct,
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

/**
 * Agenda uma ou várias sessões (série) numa única gravação.
 * `valores[i]` = valor da sessão i em centavos (do pacote ou da sessão avulsa).
 */
export async function agendarSessoes(cid: string, uid: string, n: NovaSessao, inicios: string[], valores: number[]): Promise<string[]> {
  const lote = writeBatch(db)
  const ids: string[] = []
  inicios.forEach((inicio, i) => {
    const ref = doc(collection(db, caminhoSessoes(cid)))
    lote.set(ref, base(n, inicio, uid, valores[i] ?? 0))
    ids.push(ref.id)
  })
  await lote.commit()
  return ids
}

/** Liga sessões já agendadas a um pacote, com o valor de cada uma. */
export async function vincularAoPacote(cid: string, pacoteId: string, sessoes: { id: string; valorCentavos: number }[]) {
  const lote = writeBatch(db)
  for (const s of sessoes) {
    lote.update(doc(db, caminhoSessoes(cid), s.id), { pacoteId, valorSessaoCentavos: s.valorCentavos, atualizadoEm: serverTimestamp() })
  }
  await lote.commit()
}

export type AlteracaoSessao = Partial<
  Pick<
    SessaoAgenda,
    | 'status' | 'evolucaoTexto' | 'prescricao' | 'dorAntes' | 'dorDepois' | 'pse' | 'inicio' | 'duracaoMin'
    | 'tipoSessao' | 'objetivo' | 'observacoes' | 'prescricaoModo' | 'prescricaoBlocos' | 'prescricaoTexto'
  >
>

export async function atualizarSessao(cid: string, sid: string, alteracao: AlteracaoSessao) {
  await updateDoc(doc(db, caminhoSessoes(cid), sid), { ...alteracao, atualizadoEm: serverTimestamp() })
}

/** Remarca: a sessão original fica como "remarcada" e uma nova é criada no novo horário. */
export async function remarcarSessao(cid: string, uid: string, sessao: SessaoAgenda, novoInicio: string): Promise<string> {
  const lote = writeBatch(db)
  const nova = doc(collection(db, caminhoSessoes(cid)))
  const n: NovaSessao = {
    pacienteId: sessao.pacienteId,
    pacienteNome: sessao.pacienteNome,
    fisioId: sessao.fisioId,
    duracaoMin: sessao.duracaoMin,
    pacoteId: sessao.pacoteId ?? null,
    comissaoPct: sessao.comissaoPct ?? 0,
  }
  // A nova sessão herda pacote, valor e comissão da original.
  lote.set(nova, { ...base(n, novoInicio, uid, sessao.valorSessaoCentavos ?? 0), remarcadaDeId: sessao.id })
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

// ── Modelos de prescrição (por clínica) ──
export const caminhoModelosPrescricao = (cid: string) => `clinicas/${cid}/modelosPrescricao`

export async function salvarModeloPrescricao(cid: string, uid: string, nome: string, p: Prescricao): Promise<string> {
  const ref = doc(collection(db, caminhoModelosPrescricao(cid)))
  await setDoc(ref, { nome: nome.trim(), modo: p.modo, blocos: p.blocos, texto: p.texto, criadoPor: uid, criadoEm: serverTimestamp() })
  return ref.id
}

export async function excluirModeloPrescricao(cid: string, id: string) {
  await deleteDoc(doc(db, caminhoModelosPrescricao(cid), id))
}

// ——— Registros avulsos de dor ———

export const caminhoRegistrosDor = (cid: string, pid: string) => `clinicas/${cid}/pacientes/${pid}/registrosDor`

export interface DadosRegistroDor {
  valor: number
  data: string
  local: string
  obs: string
}

export async function salvarRegistroDor(cid: string, pid: string, uid: string, r: DadosRegistroDor, id?: string) {
  const dados = { valor: Math.round(r.valor * 10) / 10, data: r.data, local: r.local, obs: r.obs.trim() }
  if (id) await updateDoc(doc(db, caminhoRegistrosDor(cid, pid), id), dados)
  else await setDoc(doc(collection(db, caminhoRegistrosDor(cid, pid))), { ...dados, criadoPor: uid, criadoEm: serverTimestamp() })
}

export async function excluirRegistroDor(cid: string, pid: string, id: string) {
  await deleteDoc(doc(db, caminhoRegistrosDor(cid, pid), id))
}
