import { aplicarPercentual } from './dinheiro'
import { consomeSessao, mesDe, totalPago } from './sessoes'
import { despesasFixasDoMes, type DespesaFixa } from './despesasFixas'
import type { Despesa, Pacote, Pagamento, PagamentoComissao, Sessao } from './tipos'

export interface ResumoFisio {
  fisioId: string
  sessoesRealizadas: number
  faltasCobradas: number
  faturamentoCentavos: number
  comissaoCentavos: number
  /** Comissão paga a este fisio no mês (pode ser de meses anteriores). */
  comissaoPagaCentavos?: number
}

export interface RelatorioMensal {
  mes: string // AAAA-MM
  /** Soma dos pacotes vendidos no mês (serviços vendidos). */
  vendidoCentavos: number
  /** Faturamento real por competência: sessões realizadas + faltas cobradas no mês. */
  realizadoCentavos: number
  sessoesRealizadas: number
  faltasCobradas: number
  /** Dinheiro que entrou no mês (pagamentos). */
  recebidoCentavos: number
  despesasCentavos: number
  despesasFixasCentavos: number
  despesasVariaveisCentavos: number
  /** Recebido − despesas − comissões pagas no mês. */
  saldoCaixaCentavos: number
  /** Total ainda não pago dos pacotes vendidos até o fim do mês. */
  aReceberCentavos: number
  /** Comissões geradas pelas sessões do mês (conta própria, não entram nas despesas). */
  comissoesCentavos: number
  /** Comissões pagas aos fisios no mês. Ausente em fechamentos antigos (= 0). */
  comissoesPagasCentavos?: number
  /** Resultado da clínica: realizado − comissões geradas − despesas. Ausente em fechamentos antigos. */
  resultadoCentavos?: number
  /** Sessões avulsas realizadas/cobradas no mês sem valor definido (para conferir). */
  avulsasSemValor: number
  porFisio: ResumoFisio[]
  despesasPorCategoria: { categoria: string; valorCentavos: number }[]
}

export function ultimoDiaDoMes(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  const dia = new Date(ano, m, 0).getDate()
  return `${mes}-${String(dia).padStart(2, '0')}`
}

export function gerarRelatorioMensal(
  mes: string,
  dados: {
    pacotes: Pacote[]
    pagamentos: Pagamento[]
    sessoes: Sessao[]
    despesas: Despesa[]
    despesasFixas?: DespesaFixa[]
    pagamentosComissao?: PagamentoComissao[]
    /** Sessões realizadas/faltas cobradas de todos os meses (para o "a receber" das avulsas). */
    sessoesConsumidas?: Sessao[]
  },
): RelatorioMensal {
  const { pacotes, pagamentos, sessoes, despesas } = dados
  const fimDoMes = ultimoDiaDoMes(mes)

  const vendidoCentavos = pacotes.filter((p) => mesDe(p.dataVenda) === mes).reduce((s, p) => s + p.valorTotalCentavos, 0)
  const recebidoCentavos = pagamentos.filter((pg) => mesDe(pg.data) === mes).reduce((s, pg) => s + pg.valorCentavos, 0)

  const variaveis = despesas.filter((d) => mesDe(d.data) === mes)
  const fixas = despesasFixasDoMes(dados.despesasFixas ?? [], mes)
  const doMes: Despesa[] = [...fixas, ...variaveis]
  const despesasVariaveisCentavos = variaveis.reduce((s, d) => s + d.valorCentavos, 0)
  const despesasFixasCentavos = fixas.reduce((s, d) => s + d.valorCentavos, 0)
  const despesasCentavos = despesasFixasCentavos + despesasVariaveisCentavos
  const categorias = new Map<string, number>()
  for (const d of doMes) categorias.set(d.categoria, (categorias.get(d.categoria) ?? 0) + d.valorCentavos)
  const despesasPorCategoria = [...categorias].map(([categoria, valorCentavos]) => ({ categoria, valorCentavos })).sort((a, b) => b.valorCentavos - a.valorCentavos)

  const aReceberPacotes = pacotes
    .filter((p) => p.dataVenda <= fimDoMes)
    .reduce((s, p) => s + Math.max(p.valorTotalCentavos - totalPago(pagamentos, { pacoteId: p.id, ateData: fimDoMes }), 0), 0)
  const aReceberCentavos = aReceberPacotes + aReceberAvulsas(dados.sessoesConsumidas ?? [], pagamentos, fimDoMes)

  const porFisioMapa = new Map<string, ResumoFisio>()
  let realizadoCentavos = 0
  let avulsasSemValor = 0
  for (const sessao of sessoes) {
    if (mesDe(sessao.inicio) !== mes || !consomeSessao(sessao.status)) continue
    if (!sessao.pacoteId && !sessao.valorSessaoCentavos) avulsasSemValor++
    realizadoCentavos += sessao.valorSessaoCentavos
    const r = porFisioMapa.get(sessao.fisioId) ?? { fisioId: sessao.fisioId, sessoesRealizadas: 0, faltasCobradas: 0, faturamentoCentavos: 0, comissaoCentavos: 0 }
    if (sessao.status === 'realizada') r.sessoesRealizadas++
    else r.faltasCobradas++
    r.faturamentoCentavos += sessao.valorSessaoCentavos
    r.comissaoCentavos += aplicarPercentual(sessao.valorSessaoCentavos, sessao.comissaoPct)
    porFisioMapa.set(sessao.fisioId, r)
  }
  const pagasDoMes = (dados.pagamentosComissao ?? []).filter((p) => mesDe(p.data) === mes)
  for (const p of pagasDoMes) {
    const r = porFisioMapa.get(p.fisioId) ?? { fisioId: p.fisioId, sessoesRealizadas: 0, faltasCobradas: 0, faturamentoCentavos: 0, comissaoCentavos: 0 }
    r.comissaoPagaCentavos = (r.comissaoPagaCentavos ?? 0) + p.valorCentavos
    porFisioMapa.set(p.fisioId, r)
  }
  const porFisio = [...porFisioMapa.values()].sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos)
  const comissoesCentavos = porFisio.reduce((s, f) => s + f.comissaoCentavos, 0)
  const comissoesPagasCentavos = pagasDoMes.reduce((s, p) => s + p.valorCentavos, 0)

  return {
    mes,
    vendidoCentavos,
    realizadoCentavos,
    sessoesRealizadas: porFisio.reduce((s, f) => s + f.sessoesRealizadas, 0),
    faltasCobradas: porFisio.reduce((s, f) => s + f.faltasCobradas, 0),
    recebidoCentavos,
    despesasCentavos,
    despesasFixasCentavos,
    despesasVariaveisCentavos,
    saldoCaixaCentavos: recebidoCentavos - despesasCentavos - comissoesPagasCentavos,
    aReceberCentavos,
    comissoesCentavos,
    comissoesPagasCentavos,
    resultadoCentavos: realizadoCentavos - comissoesCentavos - despesasCentavos,
    avulsasSemValor,
    porFisio,
    despesasPorCategoria,
  }
}

/** Comissões pagas no mês (fechamentos antigos não tinham o campo: nada pago). */
export const comissoesPagasDe = (r: Pick<RelatorioMensal, 'comissoesPagasCentavos'>) => r.comissoesPagasCentavos ?? 0

/** Resultado da clínica: realizado − comissões geradas − despesas (calculado se o fechamento for antigo). */
export const resultadoDe = (r: Pick<RelatorioMensal, 'resultadoCentavos' | 'realizadoCentavos' | 'comissoesCentavos' | 'despesasCentavos'>) =>
  r.resultadoCentavos ?? r.realizadoCentavos - r.comissoesCentavos - r.despesasCentavos

export interface ContaComissaoFisio {
  fisioId: string
  geradaCentavos: number
  pagaCentavos: number
  /** Gerada − paga (negativo = pago adiantado). */
  aPagarCentavos: number
}

/**
 * Conta corrente das comissões até uma data (inclusive): tudo o que as sessões geraram
 * menos tudo o que já foi pago, por fisio.
 */
export function contaComissoes(sessoes: Sessao[], pagamentos: PagamentoComissao[], ate: string): ContaComissaoFisio[] {
  const mapa = new Map<string, ContaComissaoFisio>()
  const de = (fisioId: string) => {
    const c = mapa.get(fisioId) ?? { fisioId, geradaCentavos: 0, pagaCentavos: 0, aPagarCentavos: 0 }
    mapa.set(fisioId, c)
    return c
  }
  for (const s of sessoes) {
    if (s.inicio.slice(0, 10) > ate || !consomeSessao(s.status)) continue
    const valor = aplicarPercentual(s.valorSessaoCentavos, s.comissaoPct)
    if (valor) de(s.fisioId).geradaCentavos += valor
  }
  for (const p of pagamentos) if (p.data <= ate) de(p.fisioId).pagaCentavos += p.valorCentavos
  for (const c of mapa.values()) c.aPagarCentavos = c.geradaCentavos - c.pagaCentavos
  return [...mapa.values()].sort((a, b) => b.aPagarCentavos - a.aPagarCentavos)
}

/**
 * Avulsas realizadas (ou faltas cobradas) até a data e ainda não pagas, por paciente.
 * Pagamentos sem pacote abatem as avulsas do mesmo paciente.
 */
export function aReceberAvulsas(sessoes: Sessao[], pagamentos: Pagamento[], ate: string): number {
  const devido = new Map<string, number>()
  for (const s of sessoes) {
    if (s.pacoteId || !consomeSessao(s.status) || s.inicio.slice(0, 10) > ate) continue
    devido.set(s.pacienteId, (devido.get(s.pacienteId) ?? 0) + s.valorSessaoCentavos)
  }
  let total = 0
  for (const [pacienteId, valor] of devido) {
    const pago = pagamentos.filter((p) => p.pacienteId === pacienteId && !p.pacoteId && p.data <= ate).reduce((s, p) => s + p.valorCentavos, 0)
    total += Math.max(valor - pago, 0)
  }
  return total
}
