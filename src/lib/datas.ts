import { localeAtual } from '../i18n/idioma'

/** Data de hoje no fuso local, 'AAAA-MM-DD'. */
export function hoje(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const formatadores = new Map<string, Intl.DateTimeFormat>()
function formatar(iso: string, ano: 'numeric' | '2-digit', mesAno = false): string {
  const chave = `${localeAtual()}|${ano}|${mesAno}`
  let f = formatadores.get(chave)
  if (!f) {
    f = new Intl.DateTimeFormat(localeAtual(), mesAno ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { day: '2-digit', month: '2-digit', year: ano, timeZone: 'UTC' })
    formatadores.set(chave, f)
  }
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return f.format(new Date(Date.UTC(a, m - 1, d || 1)))
}

/** 'AAAA-MM-DD' → data no formato do idioma (06/12/2026 · 12/06/2026). */
export function formatarData(iso: string | null | undefined): string {
  return iso ? formatar(iso, 'numeric') : '—'
}

/** 'AAAA-MM-DD' → data curta, com ano de 2 dígitos (para eixos de gráficos). */
export function dataCurta(iso: string): string {
  return formatar(iso, '2-digit')
}

/** 'AAAA-MM' → "dezembro de 2026" · "December 2026" · "diciembre de 2026". */
export function formatarMesAno(mes: string): string {
  return formatar(mes, 'numeric', true)
}

const utc = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}

/** 'AAAA-MM-DD' → "segunda-feira, 7 de dezembro" · "Monday, December 7". */
export function formatarDiaLongo(iso: string): string {
  return new Intl.DateTimeFormat(localeAtual(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(utc(iso))
}

/** Intervalo de datas: "7 – 13 de dezembro de 2026" · "December 7 – 13, 2026". */
export function formatarIntervalo(ini: string, fim: string): string {
  return new Intl.DateTimeFormat(localeAtual(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).formatRange(utc(ini), utc(fim))
}
