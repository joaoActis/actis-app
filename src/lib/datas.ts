/** Data de hoje no fuso local, 'AAAA-MM-DD'. */
export function hoje(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 'AAAA-MM-DD' → 'DD/MM/AAAA'. */
export function dataBR(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

/** 'AAAA-MM-DD' → 'DD/MM/AA' (para eixos de gráficos). */
export function dataCurta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a.slice(2)}`
}
