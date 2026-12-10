import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import type { DespesaFixa } from '../domain/financeiro/despesasFixas'
import { mesAnterior } from '../domain/financeiro/fechamento'
import type { RelatorioMensal } from '../domain/financeiro/relatorioMensal'
import type { FormaPagamento } from '../domain/financeiro/tipos'
import { db } from '../lib/firebase'

export const caminhoPacotes = (cid: string) => `clinicas/${cid}/pacotes`
export const caminhoPagamentos = (cid: string) => `clinicas/${cid}/pagamentos`
export const caminhoDespesas = (cid: string) => `clinicas/${cid}/despesas`
export const caminhoFechamentos = (cid: string) => `clinicas/${cid}/fechamentos`
export const caminhoPagamentosComissao = (cid: string) => `clinicas/${cid}/pagamentosComissao`

// ── Documentos como estão no banco ──
export interface PacoteDoc {
  id: string
  pacienteId: string
  pacienteNome: string
  descricao: string
  valorTotalCentavos: number
  qtdSessoes: number
  dataVenda: string
}

export interface PagamentoDoc {
  id: string
  pacienteId: string
  pacienteNome: string
  pacoteId: string | null
  data: string
  valorCentavos: number
  forma: FormaPagamento
  obs: string
}

export interface DespesaDoc {
  id: string
  data: string
  descricao: string
  categoria: string
  valorCentavos: number
}

export interface FechamentoDoc {
  id: string
  mes: string
  resumo: RelatorioMensal
  automatico: boolean
  fechadoPor: string
  fechadoEm: { toDate(): Date } | null
}

// ── Pacotes ──
export type NovoPacote = Omit<PacoteDoc, 'id'>
export interface NovoPagamento {
  data: string
  valorCentavos: number
  forma: FormaPagamento
  obs: string
}

/** Cria o pacote e, se informado, o primeiro pagamento, numa única gravação. */
export async function venderPacote(cid: string, uid: string, p: NovoPacote, pagamento?: NovoPagamento): Promise<string> {
  const lote = writeBatch(db)
  const ref = doc(collection(db, caminhoPacotes(cid)))
  lote.set(ref, { ...p, descricao: p.descricao.trim(), criadoPor: uid, criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() })
  if (pagamento) {
    lote.set(doc(collection(db, caminhoPagamentos(cid))), {
      pacienteId: p.pacienteId,
      pacienteNome: p.pacienteNome,
      pacoteId: ref.id,
      ...pagamento,
      obs: pagamento.obs.trim(),
      criadoPor: uid,
      criadoEm: serverTimestamp(),
    })
  }
  await lote.commit()
  return ref.id
}

/** Exclui um pacote sem sessões vinculadas (e os pagamentos dele). */
export async function excluirPacote(cid: string, pacoteId: string, pagamentosIds: string[]) {
  const lote = writeBatch(db)
  for (const id of pagamentosIds) lote.delete(doc(db, caminhoPagamentos(cid), id))
  lote.delete(doc(db, caminhoPacotes(cid), pacoteId))
  await lote.commit()
}

// ── Pagamentos ──
export async function registrarPagamento(cid: string, uid: string, paciente: { id: string; nome: string }, pacoteId: string | null, pg: NovoPagamento) {
  await setDoc(doc(collection(db, caminhoPagamentos(cid))), {
    pacienteId: paciente.id,
    pacienteNome: paciente.nome,
    pacoteId,
    ...pg,
    obs: pg.obs.trim(),
    criadoPor: uid,
    criadoEm: serverTimestamp(),
  })
}

export async function excluirPagamento(cid: string, id: string) {
  await deleteDoc(doc(db, caminhoPagamentos(cid), id))
}

// ── Despesas ──
export type NovaDespesa = Omit<DespesaDoc, 'id'>

export async function salvarDespesa(cid: string, uid: string, d: NovaDespesa, id?: string) {
  const dados = { ...d, descricao: d.descricao.trim(), atualizadoEm: serverTimestamp() }
  if (id) await updateDoc(doc(db, caminhoDespesas(cid), id), dados)
  else await setDoc(doc(collection(db, caminhoDespesas(cid))), { ...dados, criadoPor: uid, criadoEm: serverTimestamp() })
}

export async function excluirDespesa(cid: string, id: string) {
  await deleteDoc(doc(db, caminhoDespesas(cid), id))
}

// ── Despesas fixas ──
export const caminhoDespesasFixas = (cid: string) => `clinicas/${cid}/despesasFixas`
export type DespesaFixaDoc = DespesaFixa
export type DadosFixa = Pick<DespesaFixa, 'descricao' | 'categoria' | 'valorCentavos' | 'diaVencimento'>

export async function criarDespesaFixa(cid: string, uid: string, d: DadosFixa, inicioMes: string, fimMes: string | null = null) {
  await setDoc(doc(collection(db, caminhoDespesasFixas(cid))), {
    ...d,
    descricao: d.descricao.trim(),
    inicioMes,
    fimMes,
    criadoPor: uid,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
}

/**
 * Altera uma despesa fixa a partir de um mês. Se for o mês de início, altera direto;
 * senão encerra a atual no mês anterior e cria outra a partir de `aPartirDe` (o passado não muda).
 */
export async function alterarDespesaFixa(cid: string, uid: string, fixa: DespesaFixa, d: DadosFixa, aPartirDe: string) {
  if (aPartirDe <= fixa.inicioMes) {
    await updateDoc(doc(db, caminhoDespesasFixas(cid), fixa.id), { ...d, descricao: d.descricao.trim(), atualizadoEm: serverTimestamp() })
    return
  }
  const lote = writeBatch(db)
  lote.update(doc(db, caminhoDespesasFixas(cid), fixa.id), { fimMes: mesAnterior(aPartirDe), atualizadoEm: serverTimestamp() })
  lote.set(doc(collection(db, caminhoDespesasFixas(cid))), {
    ...d,
    descricao: d.descricao.trim(),
    inicioMes: aPartirDe,
    fimMes: fixa.fimMes,
    criadoPor: uid,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
  })
  await lote.commit()
}

/** Deixa de lançar a despesa fixa a partir de um mês (se nunca chegou a valer, apaga). */
export async function encerrarDespesaFixa(cid: string, fixa: DespesaFixa, aPartirDe: string) {
  const fim = mesAnterior(aPartirDe)
  if (fim < fixa.inicioMes) await deleteDoc(doc(db, caminhoDespesasFixas(cid), fixa.id))
  else await updateDoc(doc(db, caminhoDespesasFixas(cid), fixa.id), { fimMes: fim, atualizadoEm: serverTimestamp() })
}

// ── Comissões pagas (conta própria, fora das despesas) ──
export interface PagamentoComissaoDoc {
  id: string
  fisioId: string
  data: string
  valorCentavos: number
  obs: string
}

export async function registrarPagamentoComissao(cid: string, uid: string, p: Omit<PagamentoComissaoDoc, 'id'>) {
  await setDoc(doc(collection(db, caminhoPagamentosComissao(cid))), { ...p, obs: p.obs.trim(), criadoPor: uid, criadoEm: serverTimestamp() })
}

export async function excluirPagamentoComissao(cid: string, id: string) {
  await deleteDoc(doc(db, caminhoPagamentosComissao(cid), id))
}

// ── Fechamento ──
export async function fecharMes(cid: string, uid: string, resumo: RelatorioMensal, automatico: boolean) {
  await setDoc(doc(db, caminhoFechamentos(cid), resumo.mes), {
    mes: resumo.mes,
    resumo: JSON.parse(JSON.stringify(resumo)),
    automatico,
    fechadoPor: uid,
    fechadoEm: serverTimestamp(),
  })
}

export async function reabrirMes(cid: string, mes: string) {
  await deleteDoc(doc(db, caminhoFechamentos(cid), mes))
}
