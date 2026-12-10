// Balanço financeiro de vários meses (trimestre, semestre ou ano).
// Soma os relatórios mensais: o mês fechado entra com o valor consolidado,
// o mês aberto entra com o cálculo ao vivo, e o mês que ainda não começou fica de fora.
import { comissoesPagasDe, resultadoDe, type RelatorioMensal, type ResumoFisio } from './relatorioMensal'

export type TipoPeriodo = 'mes' | 'trimestre' | 'semestre' | 'ano'
export const TIPOS_PERIODO: TipoPeriodo[] = ['mes', 'trimestre', 'semestre', 'ano']

/** n = número do trimestre (1–4), do semestre (1–2) ou do mês (1–12); no ano é sempre 1. */
export interface Periodo {
  tipo: TipoPeriodo
  ano: number
  n: number
}

const MESES_POR_TIPO: Record<TipoPeriodo, number> = { mes: 1, trimestre: 3, semestre: 6, ano: 12 }

const doisDigitos = (n: number) => String(n).padStart(2, '0')

/** Período do tipo pedido que contém o mês 'AAAA-MM'. */
export function periodoDoMes(tipo: TipoPeriodo, mes: string): Periodo {
  const [ano, m] = mes.split('-').map(Number)
  return { tipo, ano, n: Math.floor((m - 1) / MESES_POR_TIPO[tipo]) + 1 }
}

/** Meses do período, em ordem ('AAAA-MM'). */
export function mesesDoPeriodo(p: Periodo): string[] {
  const tamanho = MESES_POR_TIPO[p.tipo]
  const primeiro = (p.n - 1) * tamanho + 1
  return Array.from({ length: tamanho }, (_, i) => `${p.ano}-${doisDigitos(primeiro + i)}`)
}

/** Período anterior (-1) ou seguinte (+1). */
export function deslocarPeriodo(p: Periodo, passos: number): Periodo {
  const porAno = 12 / MESES_POR_TIPO[p.tipo]
  const indice = p.ano * porAno + (p.n - 1) + passos
  return { tipo: p.tipo, ano: Math.floor(indice / porAno), n: (indice % porAno) + 1 }
}

/** Texto curto para a URL: 2026-12 · 2026-T4 · 2026-S2 · 2026. */
export function chavePeriodo(p: Periodo): string {
  if (p.tipo === 'mes') return `${p.ano}-${doisDigitos(p.n)}`
  if (p.tipo === 'trimestre') return `${p.ano}-T${p.n}`
  if (p.tipo === 'semestre') return `${p.ano}-S${p.n}`
  return String(p.ano)
}

/** Lê a chave da URL; devolve null se ela não combinar com o tipo. */
export function lerChavePeriodo(tipo: TipoPeriodo, chave: string | null): Periodo | null {
  if (!chave) return null
  const padroes: Record<TipoPeriodo, RegExp> = { mes: /^(\d{4})-(\d{2})$/, trimestre: /^(\d{4})-T([1-4])$/, semestre: /^(\d{4})-S([12])$/, ano: /^(\d{4})$/ }
  const r = padroes[tipo].exec(chave)
  if (!r) return null
  const n = tipo === 'ano' ? 1 : Number(r[2])
  if (tipo === 'mes' && (n < 1 || n > 12)) return null
  return { tipo, ano: Number(r[1]), n }
}

export interface MesDoBalanco {
  mes: string
  /** Nulo quando o mês ainda não começou. */
  rel: RelatorioMensal | null
  fechado: boolean
}

export interface BalancoPeriodo {
  meses: MesDoBalanco[]
  /** Soma dos meses já iniciados (o "a receber" é o saldo no fim do último deles). */
  total: Omit<RelatorioMensal, 'mes'>
  mesesContados: number
  mesesFechados: number
}

/**
 * Junta os meses do período. `relatorioDoMes` devolve o relatório (consolidado ou ao vivo) e se está fechado.
 * Meses depois de `mesAtual` não entram (despesas fixas futuras não podem pesar no resultado).
 */
export function gerarBalancoPeriodo(
  p: Periodo,
  mesAtual: string,
  relatorioDoMes: (mes: string) => { rel: RelatorioMensal; fechado: boolean },
): BalancoPeriodo {
  const meses: MesDoBalanco[] = mesesDoPeriodo(p).map((mes) => (mes > mesAtual ? { mes, rel: null, fechado: false } : { mes, ...relatorioDoMes(mes) }))
  const rels = meses.flatMap((m) => (m.rel ? [m.rel] : []))
  return { meses, total: somarRelatorios(rels), mesesContados: rels.length, mesesFechados: meses.filter((m) => m.rel && m.fechado).length }
}

/** Soma relatórios mensais (em ordem cronológica). */
export function somarRelatorios(rels: RelatorioMensal[]): Omit<RelatorioMensal, 'mes'> {
  const soma = (v: (r: RelatorioMensal) => number) => rels.reduce((s, r) => s + v(r), 0)
  const fixas = (r: RelatorioMensal) => r.despesasFixasCentavos ?? 0
  // Fechamentos antigos não separavam fixas/variáveis: nesse caso tudo conta como variável.
  const variaveis = (r: RelatorioMensal) => r.despesasVariaveisCentavos ?? r.despesasCentavos - fixas(r)

  const fisios = new Map<string, ResumoFisio>()
  const categorias = new Map<string, number>()
  for (const r of rels) {
    for (const f of r.porFisio) {
      const a = fisios.get(f.fisioId) ?? { fisioId: f.fisioId, sessoesRealizadas: 0, faltasCobradas: 0, faturamentoCentavos: 0, comissaoCentavos: 0 }
      a.sessoesRealizadas += f.sessoesRealizadas
      a.faltasCobradas += f.faltasCobradas
      a.faturamentoCentavos += f.faturamentoCentavos
      a.comissaoCentavos += f.comissaoCentavos
      if (f.comissaoPagaCentavos) a.comissaoPagaCentavos = (a.comissaoPagaCentavos ?? 0) + f.comissaoPagaCentavos
      fisios.set(f.fisioId, a)
    }
    for (const c of r.despesasPorCategoria) categorias.set(c.categoria, (categorias.get(c.categoria) ?? 0) + c.valorCentavos)
  }

  const recebidoCentavos = soma((r) => r.recebidoCentavos)
  const despesasCentavos = soma((r) => r.despesasCentavos)
  const comissoesPagasCentavos = soma(comissoesPagasDe)
  return {
    vendidoCentavos: soma((r) => r.vendidoCentavos),
    realizadoCentavos: soma((r) => r.realizadoCentavos),
    sessoesRealizadas: soma((r) => r.sessoesRealizadas),
    faltasCobradas: soma((r) => r.faltasCobradas),
    recebidoCentavos,
    despesasCentavos,
    despesasFixasCentavos: soma(fixas),
    despesasVariaveisCentavos: soma(variaveis),
    saldoCaixaCentavos: recebidoCentavos - despesasCentavos - comissoesPagasCentavos,
    aReceberCentavos: rels.length ? rels[rels.length - 1].aReceberCentavos : 0,
    comissoesCentavos: soma((r) => r.comissoesCentavos),
    comissoesPagasCentavos,
    resultadoCentavos: soma(resultadoDe),
    avulsasSemValor: soma((r) => r.avulsasSemValor),
    porFisio: [...fisios.values()].sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos),
    despesasPorCategoria: [...categorias].map(([categoria, valorCentavos]) => ({ categoria, valorCentavos })).sort((a, b) => b.valorCentavos - a.valorCentavos),
  }
}
