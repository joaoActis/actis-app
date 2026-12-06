import { adicionarDias, diaDaSemana, inicioDaSemana, minutosDoDia } from './datas'
import type { FasePlanejamento, SessaoAgenda } from './tipos'

export const MAX_SESSOES_SERIE = 60

/**
 * Datas de uma série de sessões: a partir de `dataInicio` (inclusive), nos dias da semana
 * escolhidos (0 = domingo … 6 = sábado), até completar `quantidade`.
 * Ex.: 12 sessões, seg/qua/sex → 3x por semana durante 4 semanas.
 */
export function gerarSerie(dataInicio: string, diasSemana: number[], horario: string, quantidade: number): string[] {
  if (!diasSemana.length) throw new Error('Escolha pelo menos um dia da semana.')
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > MAX_SESSOES_SERIE) {
    throw new Error(`A quantidade de sessões deve ser entre 1 e ${MAX_SESSOES_SERIE}.`)
  }
  const dias = new Set(diasSemana)
  const resultado: string[] = []
  let data = dataInicio
  while (resultado.length < quantidade) {
    if (dias.has(diaDaSemana(data))) resultado.push(`${data}T${horario}`)
    data = adicionarDias(data, 1)
  }
  return resultado
}

/** Carga interna da sessão (método PSE da sessão / Foster): PSE (0–10) × duração em minutos, em UA. */
export function cargaDaSessao(pse: number | null | undefined, duracaoMin: number | null | undefined): number | null {
  if (pse == null || duracaoMin == null || pse < 0 || duracaoMin <= 0) return null
  return Math.round(pse * duracaoMin)
}

/** Sessões que contam como atendimento feito (para dor e carga). */
export function sessaoRealizada(s: Pick<SessaoAgenda, 'status'>): boolean {
  return s.status === 'realizada'
}

export interface CargaSemanal {
  semana: string // segunda-feira
  carga: number
  sessoes: number
}

/** Soma da carga por semana (segunda a domingo), só com sessões realizadas que têm PSE. */
export function cargaPorSemana(sessoes: SessaoAgenda[]): CargaSemanal[] {
  const mapa = new Map<string, CargaSemanal>()
  for (const s of sessoes) {
    if (!sessaoRealizada(s)) continue
    const c = cargaDaSessao(s.pse, s.duracaoMin)
    if (c == null) continue
    const semana = inicioDaSemana(s.inicio.slice(0, 10))
    const item = mapa.get(semana) ?? { semana, carga: 0, sessoes: 0 }
    item.carga += c
    item.sessoes++
    mapa.set(semana, item)
  }
  return [...mapa.values()].sort((a, b) => a.semana.localeCompare(b.semana))
}

/** Fase do planejamento em vigor numa data (a primeira que contém a data). */
export function faseNaData(fases: FasePlanejamento[], data: string): FasePlanejamento | undefined {
  return fases.find((f) => f.inicio <= data && data <= f.fim)
}

export interface EventoPosicionado<T> {
  evento: T
  coluna: number
  colunas: number
}

/**
 * Distribui eventos de um mesmo dia em colunas quando os horários se sobrepõem,
 * para que fiquem lado a lado na visão de dia/semana.
 */
export function posicionarNoDia<T extends { inicio: string; duracaoMin: number }>(eventos: T[]): EventoPosicionado<T>[] {
  const ordenados = [...eventos].sort((a, b) => a.inicio.localeCompare(b.inicio) || b.duracaoMin - a.duracaoMin)
  const resultado: EventoPosicionado<T>[] = []
  let grupo: EventoPosicionado<T>[] = []
  let fimGrupo = -1
  let fimColunas: number[] = []

  const fecharGrupo = () => {
    for (const g of grupo) g.colunas = fimColunas.length
    resultado.push(...grupo)
    grupo = []
    fimColunas = []
  }

  for (const ev of ordenados) {
    const ini = minutosDoDia(ev.inicio)
    const fim = ini + ev.duracaoMin
    if (grupo.length && ini >= fimGrupo) fecharGrupo()
    let coluna = fimColunas.findIndex((f) => f <= ini)
    if (coluna === -1) {
      coluna = fimColunas.length
      fimColunas.push(fim)
    } else fimColunas[coluna] = fim
    grupo.push({ evento: ev, coluna, colunas: 1 })
    fimGrupo = Math.max(fimGrupo, fim)
  }
  fecharGrupo()
  return resultado
}
