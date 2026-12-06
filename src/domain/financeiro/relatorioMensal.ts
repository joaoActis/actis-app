import { aplicarPercentual } from './dinheiro'
import { consomeSessao, mesDe, totalPagoAte } from './sessoes'
import type { Despesa, Pacote, Sessao } from './tipos'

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
  /** Dinheiro que entrou no mês (pagamentos). */
  recebidoCentavos: number
  despesasCentavos: number
  /** Recebido − despesas. */
  saldoCaixaCentavos: number
  /** Total ainda não pago dos pacotes vendidos até o fim do mês. */
  aReceberCentavos: number
  comissoesCentavos: number
  porFisio: ResumoFisio[]
}

function ultimoDiaDoMes(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  const dia = new Date(ano, m, 0).getDate()
  return `${mes}-${String(dia).padStart(2, '0')}`
}

export function gerarRelatorioMensal(
  mes: string,
  dados: { pacotes: Pacote[]; sessoes: Sessao[]; despesas: Despesa[] },
): RelatorioMensal {
  const { pacotes, sessoes, despesas } = dados
  const fimDoMes = ultimoDiaDoMes(mes)

  const vendidoCentavos = pacotes
    .filter((p) => mesDe(p.dataVenda) === mes)
    .reduce((s, p) => s + p.valorTotalCentavos, 0)

  const recebidoCentavos = pacotes
    .flatMap((p) => p.pagamentos)
    .filter((pg) => mesDe(pg.data) === mes)
    .reduce((s, pg) => s + pg.valorCentavos, 0)

  const despesasCentavos = despesas
    .filter((d) => mesDe(d.data) === mes)
    .reduce((s, d) => s + d.valorCentavos, 0)

  const aReceberCentavos = pacotes
    .filter((p) => p.dataVenda <= fimDoMes)
    .reduce((s, p) => s + Math.max(p.valorTotalCentavos - totalPagoAte(p, fimDoMes), 0), 0)

  const porFisioMapa = new Map<string, ResumoFisio>()
  let realizadoCentavos = 0
  for (const sessao of sessoes) {
    if (mesDe(sessao.inicio) !== mes || !consomeSessao(sessao.status)) continue
    realizadoCentavos += sessao.valorSessaoCentavos
    const r = porFisioMapa.get(sessao.fisioId) ?? {
      fisioId: sessao.fisioId,
      sessoesRealizadas: 0,
      faltasCobradas: 0,
      faturamentoCentavos: 0,
      comissaoCentavos: 0,
    }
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
    recebidoCentavos,
    despesasCentavos,
    saldoCaixaCentavos: recebidoCentavos - despesasCentavos,
    aReceberCentavos,
    comissoesCentavos: porFisio.reduce((s, f) => s + f.comissaoCentavos, 0),
    porFisio,
  }
}
