import type { SessaoAgenda } from '../domain/agenda/tipos'
import type { Pacote, Pagamento, Sessao } from '../domain/financeiro/tipos'
import { useConsulta } from '../lib/useFirestore'
import { caminhoDespesasFixas, caminhoPacotes, caminhoPagamentos, type DespesaFixaDoc, type PacoteDoc, type PagamentoDoc } from './servicoFinanceiro'

const SEM_FILTRO: [] = []

/** Pacotes de um paciente (mais recente primeiro). `ativo` falso = não carregar. */
export function usePacotesPaciente(cid: string, pacienteId: string, ativo = true) {
  return useConsulta<PacoteDoc>(ativo && pacienteId ? caminhoPacotes(cid) : null, [['pacienteId', '==', pacienteId]], 'dataVenda', 'desc')
}

export function usePagamentosPaciente(cid: string, pacienteId: string, ativo = true) {
  return useConsulta<PagamentoDoc>(ativo && pacienteId ? caminhoPagamentos(cid) : null, [['pacienteId', '==', pacienteId]], 'data', 'desc')
}

export function useTodosPacotes(cid: string, ativo = true) {
  return useConsulta<PacoteDoc>(ativo ? caminhoPacotes(cid) : null, SEM_FILTRO, 'dataVenda', 'desc')
}

export function useDespesasFixas(cid: string, ativo = true) {
  return useConsulta<DespesaFixaDoc>(ativo ? caminhoDespesasFixas(cid) : null, SEM_FILTRO, 'inicioMes', 'asc')
}

export function useTodosPagamentos(cid: string, ativo = true) {
  return useConsulta<PagamentoDoc>(ativo ? caminhoPagamentos(cid) : null, SEM_FILTRO, 'data', 'desc')
}

// ── Conversões para as regras financeiras (src/domain/financeiro) ──
export const paraSessao = (s: SessaoAgenda): Sessao => ({
  id: s.id,
  pacienteId: s.pacienteId,
  fisioId: s.fisioId,
  pacoteId: s.pacoteId ?? null,
  inicio: s.inicio,
  status: s.status,
  valorSessaoCentavos: s.valorSessaoCentavos ?? 0,
  comissaoPct: s.comissaoPct ?? 0,
})
export const paraPacote = (p: PacoteDoc): Pacote => ({ id: p.id, pacienteId: p.pacienteId, valorTotalCentavos: p.valorTotalCentavos, qtdSessoes: p.qtdSessoes, dataVenda: p.dataVenda })
export const paraPagamento = (p: PagamentoDoc): Pagamento => ({ id: p.id, pacienteId: p.pacienteId, pacoteId: p.pacoteId ?? null, data: p.data, valorCentavos: p.valorCentavos })
