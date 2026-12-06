import type { Pacote, Sessao, StatusSessao } from './tipos'

/** Sessões que descontam do pacote, entram no faturamento realizado e na comissão. */
export function consomeSessao(status: StatusSessao): boolean {
  return status === 'realizada' || status === 'falta_cobrada'
}

/** Mês de competência ('AAAA-MM') de uma data ou data-hora local. */
export function mesDe(data: string): string {
  return data.slice(0, 7)
}

export interface SaldoPacote {
  consumidas: number
  agendadas: number
  restantes: number // ainda não consumidas
  semAgendar: number // nem consumidas nem agendadas
  acabando: boolean
}

/** Situação do pacote. "acabando" = restam 2 ou menos sessões para consumir. */
export function saldoDoPacote(pacote: Pacote, sessoes: Sessao[]): SaldoPacote {
  const doPacote = sessoes.filter((s) => s.pacoteId === pacote.id)
  const consumidas = doPacote.filter((s) => consomeSessao(s.status)).length
  const agendadas = doPacote.filter((s) => s.status === 'agendada').length
  const restantes = Math.max(pacote.qtdSessoes - consumidas, 0)
  return {
    consumidas,
    agendadas,
    restantes,
    semAgendar: Math.max(restantes - agendadas, 0),
    acabando: restantes <= 2,
  }
}

export function totalPagoAte(pacote: Pacote, ateData?: string): number {
  return pacote.pagamentos
    .filter((p) => !ateData || p.data <= ateData)
    .reduce((soma, p) => soma + p.valorCentavos, 0)
}
