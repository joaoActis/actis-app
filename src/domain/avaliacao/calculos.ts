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
  if (valor < 18.5) return 'Abaixo do peso'
  if (valor < 25) return 'Peso adequado'
  if (valor < 30) return 'Sobrepeso'
  if (valor < 35) return 'Obesidade grau I'
  if (valor < 40) return 'Obesidade grau II'
  return 'Obesidade grau III'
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
        const a = assimetria(r.d, r.e, r.melhor)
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
