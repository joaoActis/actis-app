import { t } from '../../i18n'
import type { Avaliacao, Lado, ResultadoTeste } from './tipos'

/** Idade em anos completos na data de referência ('AAAA-MM-DD'). */
export function idadeEm(nascimento: string, referencia: string): number {
  const [an, mn, dn] = nascimento.split('-').map(Number)
  const [ar, mr, dr] = referencia.split('-').map(Number)
  let idade = ar - an
  if (mr < mn || (mr === mn && dr < dn)) idade--
  return idade
}

export function imc(pesoKg: number | null, alturaCm: number | null): number | null {
  if (!pesoKg || !alturaCm || pesoKg <= 0 || alturaCm <= 0) return null
  const m = alturaCm / 100
  return Math.round((pesoKg / (m * m)) * 10) / 10
}

export function classificacaoImc(valor: number): string {
  const limites = [18.5, 25, 30, 35, 40]
  const i = limites.findIndex((l) => valor < l)
  return t().avaliacao.classesImc[i < 0 ? limites.length : i]
}

export const LIMITE_ASSIMETRIA_PCT = 10

export interface Assimetria {
  diferenca: number // |D − E| na unidade do teste
  deficitPct: number // déficit do lado pior em relação ao melhor (= 100 − LSI)
  ladoPior: Lado | null // null quando iguais
  alerta: boolean // déficit acima de 10%
}

/**
 * Compara os dois lados. O déficit é (1 − menor/maior) × 100, que equivale a 100 − LSI
 * tanto para testes em que maior é melhor (distância, graus) quanto menor é melhor (tempo).
 */
export function assimetria(d: number | null | undefined, e: number | null | undefined, melhor: 'maior' | 'menor' = 'maior'): Assimetria | null {
  if (d == null || e == null || Number.isNaN(d) || Number.isNaN(e)) return null
  const maior = Math.max(d, e)
  const menor = Math.min(d, e)
  const deficitPct = maior <= 0 ? 0 : Math.round((1 - menor / maior) * 1000) / 10
  let ladoPior: Lado | null = null
  if (d !== e) ladoPior = (melhor === 'maior') === d < e ? 'D' : 'E'
  return { diferenca: Math.round(Math.abs(d - e) * 100) / 100, deficitPct, ladoPior, alerta: deficitPct > LIMITE_ASSIMETRIA_PCT }
}

type CamposDiferenca = Pick<ResultadoTeste, 'd' | 'e' | 'melhor' | 'campos' | 'faixaOkPct'>

/** O teste tem dois campos próprios (ex.: CMJ e SJ) em vez de lado direito e esquerdo? */
export const ehComparativo = (r: { campos?: [string, string] }) => !!r.campos

/** Fora da faixa adequada? Sem faixa própria vale a regra geral: alerta acima de 10%. */
export function foraDaFaixa(pct: number, faixaOkPct?: [number, number]): boolean {
  if (!faixaOkPct) return pct > LIMITE_ASSIMETRIA_PCT
  return pct < faixaOkPct[0] || pct > faixaOkPct[1]
}

/**
 * Diferença entre os dois valores de um teste bilateral.
 * - Lados D/E: déficit do lado pior (regra geral).
 * - Testes comparativos (ex.: CMJ × SJ): (1º − 2º) / 2º × 100, podendo ser negativo.
 */
export function diferencaDoTeste(r: CamposDiferenca): Assimetria | null {
  if (!ehComparativo(r)) {
    const a = assimetria(r.d, r.e, r.melhor)
    return a && { ...a, alerta: foraDaFaixa(a.deficitPct, r.faixaOkPct) }
  }
  const { d, e } = r
  if (d == null || e == null || Number.isNaN(d) || Number.isNaN(e) || e <= 0) return null
  const pct = Math.round(((d - e) / e) * 1000) / 10
  return { diferenca: Math.round(Math.abs(d - e) * 100) / 100, deficitPct: pct, ladoPior: null, alerta: foraDaFaixa(pct, r.faixaOkPct) }
}

export interface PontoEvolucao {
  data: string
  d?: number
  e?: number
  valor?: number
  deficitPct?: number
}

/** Série histórica de um teste numérico, em ordem de data, para os gráficos de evolução. */
export function serieDoTeste(avaliacoes: Avaliacao[], testeId: string): PontoEvolucao[] {
  return [...avaliacoes]
    .sort((a, b) => a.data.localeCompare(b.data))
    .flatMap((av) => {
      const r = av.testes.find((t) => t.testeId === testeId)
      if (!r) return []
      if (r.tipo === 'bilateral') {
        if (r.d == null && r.e == null) return []
        const ponto: PontoEvolucao = { data: av.data }
        if (r.d != null) ponto.d = r.d
        if (r.e != null) ponto.e = r.e
        const a = diferencaDoTeste(r)
        if (a) ponto.deficitPct = a.deficitPct
        return [ponto]
      }
      if (r.tipo === 'unico' && r.valor != null) return [{ data: av.data, valor: r.valor }]
      return []
    })
}

/** Testes numéricos presentes em pelo menos uma avaliação (para escolher qual gráfico ver). */
export function testesComHistorico(avaliacoes: Avaliacao[]): ResultadoTeste[] {
  const vistos = new Map<string, ResultadoTeste>()
  for (const av of [...avaliacoes].sort((a, b) => b.data.localeCompare(a.data))) {
    for (const t of av.testes) {
      if (t.tipo === 'qualitativo' || vistos.has(t.testeId)) continue
      const temValor = t.tipo === 'bilateral' ? t.d != null || t.e != null : t.valor != null
      if (temValor) vistos.set(t.testeId, t)
    }
  }
  return [...vistos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
