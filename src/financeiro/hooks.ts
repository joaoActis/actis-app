import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { caminhoSessoes } from '../agenda/servicoAgenda'
import type { SessaoAgenda } from '../domain/agenda/tipos'
import type { Pacote, Pagamento, PagamentoComissao, Sessao } from '../domain/financeiro/tipos'
import { db } from '../lib/firebase'
import { useConsulta, type EstadoDados } from '../lib/useFirestore'
import {
  caminhoDespesasFixas,
  caminhoPacotes,
  caminhoPagamentos,
  caminhoPagamentosComissao,
  type DespesaFixaDoc,
  type PacoteDoc,
  type PagamentoComissaoDoc,
  type PagamentoDoc,
} from './servicoFinanceiro'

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

export function usePagamentosComissao(cid: string, ativo = true) {
  return useConsulta<PagamentoComissaoDoc>(ativo ? caminhoPagamentosComissao(cid) : null, SEM_FILTRO, 'data', 'desc')
}

/** Todas as sessões que geram comissão (realizadas e faltas cobradas), para a conta corrente das comissões. */
export function useSessoesQueGeramComissao(cid: string, ativo = true): EstadoDados<SessaoAgenda[]> {
  const [estado, setEstado] = useState<EstadoDados<SessaoAgenda[]>>({ dados: [], carregando: ativo, erro: false })
  useEffect(() => {
    if (!ativo) return
    const q = query(collection(db, caminhoSessoes(cid)), where('status', 'in', ['realizada', 'falta_cobrada']))
    return onSnapshot(
      q,
      (s) => setEstado({ dados: s.docs.map((d) => ({ id: d.id, ...d.data() }) as SessaoAgenda), carregando: false, erro: false }),
      () => setEstado({ dados: [], carregando: false, erro: true }),
    )
  }, [cid, ativo])
  return estado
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
export const paraPagamentoComissao = (p: PagamentoComissaoDoc): PagamentoComissao => ({ id: p.id, fisioId: p.fisioId, data: p.data, valorCentavos: p.valorCentavos })
