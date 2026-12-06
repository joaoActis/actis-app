import { localeAtual } from '../../i18n/idioma'

const formatadores = new Map<string, Intl.NumberFormat>()

/** Valor em reais no formato do idioma atual (R$ 1.800,00 · R$1,800.00). */
export function formatarReais(centavos: number): string {
  const locale = localeAtual()
  let f = formatadores.get(locale)
  if (!f) formatadores.set(locale, (f = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' })))
  return f.format(centavos / 100)
}

export function reaisParaCentavos(reais: number): number {
  return Math.round(reais * 100)
}

/**
 * Divide um valor total em N parcelas inteiras (centavos).
 * O resto da divisão vai para a última parcela, para a soma bater exatamente.
 * Ex.: R$ 1.000,00 em 3 → 333,33 + 333,33 + 333,34
 */
export function dividirEmParcelas(totalCentavos: number, qtd: number): number[] {
  if (!Number.isInteger(qtd) || qtd <= 0) throw new Error('Quantidade de sessões deve ser um inteiro maior que zero')
  if (!Number.isInteger(totalCentavos) || totalCentavos < 0) throw new Error('Valor total inválido')
  const base = Math.floor(totalCentavos / qtd)
  const parcelas = Array.from({ length: qtd }, () => base)
  parcelas[qtd - 1] += totalCentavos - base * qtd
  return parcelas
}

/** Percentual aplicado a um valor, arredondado ao centavo. */
export function aplicarPercentual(centavos: number, pct: number): number {
  return Math.round((centavos * pct) / 100)
}
