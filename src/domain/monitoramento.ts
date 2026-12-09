// Monitoramento de dor (registros avulsos) e de carga interna (sPSE) dia a dia.
import { adicionarDias } from './agenda/datas'

// ── Dor ──

/** Locais da dor agrupados por região (chaves; os nomes ficam nos textos). */
export const LOCAIS_DOR = {
  mmii: [
    'quadrilD', 'quadrilE', 'gluteoD', 'gluteoE', 'adutorD', 'adutorE', 'quadricepsD', 'quadricepsE',
    'isquiosD', 'isquiosE', 'joelhoD', 'joelhoE', 'tibiaD', 'tibiaE', 'panturrilhaD', 'panturrilhaE',
    'tornozeloD', 'tornozeloE', 'calcanharD', 'calcanharE', 'aquilesD', 'aquilesE', 'peD', 'peE',
  ],
  mmss: ['ombroD', 'ombroE', 'cotoveloD', 'cotoveloE', 'antebracoD', 'antebracoE', 'punhoD', 'punhoE', 'maoD', 'maoE'],
  tronco: ['cabeca', 'cervical', 'trapezioD', 'trapezioE', 'toracica', 'lombar', 'abdomen', 'pubis'],
} as const

export type RegiaoDor = keyof typeof LOCAIS_DOR
export const TODOS_LOCAIS_DOR: string[] = Object.values(LOCAIS_DOR).flat()

export interface RegistroDor {
  id: string
  valor: number // 0–10, uma casa decimal
  data: string // AAAA-MM-DD
  local: string // chave de LOCAIS_DOR
  obs: string
}

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length
const arred = (v: number, casas: number) => Math.round(v * 10 ** casas) / 10 ** casas

/** Desvio-padrão amostral (n − 1), como o DESVPAD do Excel. */
export function desvioPadrao(v: number[]): number {
  if (v.length < 2) return 0
  const m = media(v)
  return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1))
}

/** %CV = desvio-padrão / média × 100. Nulo com menos de 2 valores ou média zero. */
export function cvPct(v: number[]): number | null {
  if (v.length < 2) return null
  const m = media(v)
  return m > 0 ? arred((desvioPadrao(v) / m) * 100, 1) : null
}

export interface PontoDorDiario {
  data: string
  valor: number // média do dia (se houver mais de um registro)
  registros: number
  media7: number // média dos registros dos últimos 7 dias (dias sem registro não entram)
  cv7: number | null
}

/**
 * Dor dia a dia, de um local (ou de todos). Dias sem registro não contam como dor zero:
 * a média e o %CV de 7 dias usam só os dias registrados nessa janela.
 */
export function serieDor(registros: Pick<RegistroDor, 'data' | 'valor' | 'local'>[], local?: string): PontoDorDiario[] {
  const porDia = new Map<string, number[]>()
  for (const r of registros) {
    if (local && r.local !== local) continue
    porDia.set(r.data, [...(porDia.get(r.data) ?? []), r.valor])
  }
  const dias = [...porDia.keys()].sort()
  const valorDia = new Map(dias.map((d) => [d, arred(media(porDia.get(d)!), 1)]))
  return dias.map((d) => {
    const inicio = adicionarDias(d, -6)
    const janela = dias.filter((x) => x >= inicio && x <= d).map((x) => valorDia.get(x)!)
    return { data: d, valor: valorDia.get(d)!, registros: porDia.get(d)!.length, media7: arred(media(janela), 1), cv7: cvPct(janela) }
  })
}

// ── Carga (sPSE) ──

export const JANELA_AGUDA = 7
export const JANELA_CRONICA = 20

export interface DiaCarga {
  data: string
  carga: number // soma da sPSE do dia (UA); 0 = descanso
  pse: number | null // média do dia ponderada pela duração
  minutos: number
  sessoes: number
  mm7: number | null // média móvel de 7 dias da carga (descanso = 0)
  mm20: number | null
  pseMm7: number | null // média do PSE dos dias treinados nos últimos 7 dias
  cv7: number | null // %CV da carga nos últimos 7 dias
  acwr: number | null // aguda (7 d) / crônica (20 d)
}

/**
 * Série diária de carga a partir das sessões com PSE e duração.
 * Vai do primeiro dia com carga até `ate` (normalmente hoje); dias sem sessão valem 0.
 * As médias de 7 e 20 dias só aparecem quando a janela inteira já existe.
 */
export function serieCarga(sessoes: { inicio: string; pse: number | null; duracaoMin: number | null }[], ate: string): DiaCarga[] {
  const porDia = new Map<string, { carga: number; pseMin: number; minutos: number; sessoes: number }>()
  for (const s of sessoes) {
    if (s.pse == null || s.duracaoMin == null || s.pse < 0 || s.duracaoMin <= 0) continue
    const d = s.inicio.slice(0, 10)
    const item = porDia.get(d) ?? { carga: 0, pseMin: 0, minutos: 0, sessoes: 0 }
    item.carga += s.pse * s.duracaoMin
    item.pseMin += s.pse * s.duracaoMin
    item.minutos += s.duracaoMin
    item.sessoes++
    porDia.set(d, item)
  }
  if (!porDia.size) return []
  const datas = [...porDia.keys()].sort()
  const fim = datas[datas.length - 1] > ate ? datas[datas.length - 1] : ate
  const dias: DiaCarga[] = []
  for (let d = datas[0]; d <= fim; d = adicionarDias(d, 1)) {
    const item = porDia.get(d)
    dias.push({
      data: d,
      carga: item ? Math.round(item.carga) : 0,
      pse: item ? arred(item.pseMin / item.minutos, 1) : null,
      minutos: item?.minutos ?? 0,
      sessoes: item?.sessoes ?? 0,
      mm7: null,
      mm20: null,
      pseMm7: null,
      cv7: null,
      acwr: null,
    })
  }
  dias.forEach((dia, i) => {
    const pses = dias.slice(Math.max(0, i - JANELA_AGUDA + 1), i + 1).map((x) => x.pse).filter((x): x is number => x != null)
    dia.pseMm7 = pses.length ? arred(media(pses), 1) : null
    if (i >= JANELA_AGUDA - 1) {
      const sete = dias.slice(i - JANELA_AGUDA + 1, i + 1).map((x) => x.carga)
      const m7 = media(sete)
      dia.mm7 = arred(m7, 1)
      dia.cv7 = cvPct(sete)
      if (i >= JANELA_CRONICA - 1) {
        const m20 = media(dias.slice(i - JANELA_CRONICA + 1, i + 1).map((x) => x.carga))
        dia.mm20 = arred(m20, 1)
        dia.acwr = m20 > 0 ? arred(m7 / m20, 2) : null
      }
    }
  })
  return dias
}

/** Faixa do ACWR: < 0,8 reduzida · 0,8–1,3 controlada · 1,3–1,5 atenção · > 1,5 risco. */
export function faixaAcwr(v: number): 'reduzida' | 'controlada' | 'atencao' | 'risco' {
  if (v < 0.8) return 'reduzida'
  if (v <= 1.3) return 'controlada'
  if (v <= 1.5) return 'atencao'
  return 'risco'
}

/** Faixa do PSE: 1–3 leve · 4–6 moderado · 7–8 intenso · 9–10 extremo. */
export function faixaPse(v: number): 'leve' | 'moderado' | 'intenso' | 'extremo' {
  if (v < 3.5) return 'leve'
  if (v < 6.5) return 'moderado'
  if (v < 8.5) return 'intenso'
  return 'extremo'
}
