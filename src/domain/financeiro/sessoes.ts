import { dividirEmParcelas } from './dinheiro'
import type { Pacote, Pagamento, Sessao, StatusSessao } from './tipos'

/** Sessões que descontam do pacote, entram no faturamento realizado e na comissão. */
export function consomeSessao(status: StatusSessao): boolean {
  return status === 'realizada' || status === 'falta_cobrada'
}

/** Sessões que ocupam uma vaga do pacote (já usadas ou ainda por acontecer). */
export function ocupaVaga(status: StatusSessao): boolean {
  return consomeSessao(status) || status === 'agendada'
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
export function saldoDoPacote(pacote: Pick<Pacote, 'id' | 'qtdSessoes'>, sessoes: Pick<Sessao, 'pacoteId' | 'status'>[]): SaldoPacote {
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

/**
 * Valores das próximas sessões a vincular ao pacote.
 * Cada sessão vale total ÷ quantidade; a que completa o pacote recebe o resto, para que a soma
 * das sessões seja exatamente o valor do pacote. Lança erro se não houver vagas suficientes.
 * `valoresOcupados` = valores das sessões do pacote que já ocupam vaga (agendadas, realizadas, faltas cobradas).
 */
export function valoresParaNovasSessoes(pacote: Pick<Pacote, 'valorTotalCentavos' | 'qtdSessoes'>, valoresOcupados: number[], quantidade: number): number[] {
  const [base] = dividirEmParcelas(pacote.valorTotalCentavos, pacote.qtdSessoes)
  const livres = Math.max(pacote.qtdSessoes - valoresOcupados.length, 0)
  if (quantidade > livres) {
    throw new Error(livres === 0 ? 'Este pacote não tem mais sessões disponíveis.' : `Este pacote só tem ${livres} sessão(ões) disponível(is).`)
  }
  let soma = valoresOcupados.reduce((a, b) => a + b, 0)
  return Array.from({ length: quantidade }, (_, i) => {
    const completa = valoresOcupados.length + i === pacote.qtdSessoes - 1
    const valor = completa ? Math.max(pacote.valorTotalCentavos - soma, 0) : base
    soma += valor
    return valor
  })
}

export function totalPago(pagamentos: Pick<Pagamento, 'pacoteId' | 'data' | 'valorCentavos'>[], filtro: { pacoteId?: string; ateData?: string } = {}): number {
  return pagamentos
    .filter((p) => (filtro.pacoteId === undefined || p.pacoteId === filtro.pacoteId) && (!filtro.ateData || p.data <= filtro.ateData))
    .reduce((soma, p) => soma + p.valorCentavos, 0)
}

export interface SaldoPaciente {
  /** Pacotes vendidos + sessões avulsas já realizadas/cobradas. */
  devidoCentavos: number
  pagoCentavos: number
  /** Positivo = paciente deve; negativo = crédito do paciente. */
  saldoCentavos: number
}

export function saldoDoPaciente(pacotes: Pacote[], pagamentos: Pagamento[], sessoes: Sessao[]): SaldoPaciente {
  const pacotesCentavos = pacotes.reduce((s, p) => s + p.valorTotalCentavos, 0)
  const avulsasCentavos = sessoes.filter((s) => !s.pacoteId && consomeSessao(s.status)).reduce((s, x) => s + x.valorSessaoCentavos, 0)
  const devidoCentavos = pacotesCentavos + avulsasCentavos
  const pagoCentavos = totalPago(pagamentos)
  return { devidoCentavos, pagoCentavos, saldoCentavos: devidoCentavos - pagoCentavos }
}
