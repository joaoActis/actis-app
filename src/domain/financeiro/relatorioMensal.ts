import { aplicarPercentual } from './dinheiro'
import { consomeSessao, mesDe, totalPago } from './sessoes'
import { despesasFixasDoMes, type DespesaFixa } from './despesasFixas'
import type { Despesa, Pacote, Pagamento, Sessao } from './tipos'

export interface ResumoFisio {
  fisioId: string
  sessoesRealizadas: number
  faltasCobradas: number
  faturamentoCentavos: number
  comissaoCentavos: number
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
  /** Recebido − despesas. */
  saldoCaixaCentavos: number
  /** Total ainda não pago dos pacotes vendidos até o fim do mês. */
  aReceberCentavos: number
  comissoesCentavos: number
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
  dados: { pacotes: Pacote[]; pagamentos: Pagamento[]; sessoes: Sessao[]; despesas: Despesa[]; despesasFixas?: DespesaFixa[] },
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

  const aReceberCentavos = pacotes
    .filter((p) => p.dataVenda <= fimDoMes)
    .reduce((s, p) => s + Math.max(p.valorTotalCentavos - totalPago(pagamentos, { pacoteId: p.id, ateData: fimDoMes }), 0), 0)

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
  const porFisio = [...porFisioMapa.values()].sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos)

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
    saldoCaixaCentavos: recebidoCentavos - despesasCentavos,
    aReceberCentavos,
    comissoesCentavos: porFisio.reduce((s, f) => s + f.comissaoCentavos, 0),
    avulsasSemValor,
    porFisio,
    despesasPorCategoria,
  }
}
