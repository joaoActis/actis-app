// Tipos do domínio financeiro. Todos os valores em CENTAVOS (inteiros),
// para evitar erros de arredondamento com números decimais.
// Datas em texto local: 'AAAA-MM-DD' (data) e 'AAAA-MM-DDTHH:mm' (data e hora).

export type StatusSessao =
  | 'agendada'
  | 'realizada'
  | 'falta_cobrada' // falta ou desmarcação que a clínica decidiu cobrar
  | 'falta_nao_cobrada'
  | 'remarcada' // a sessão foi movida; a nova data é outra sessão

export const ROTULO_STATUS: Record<StatusSessao, string> = {
  agendada: 'Agendada',
  realizada: 'Realizada',
  falta_cobrada: 'Falta/desmarcação cobrada',
  falta_nao_cobrada: 'Falta não cobrada',
  remarcada: 'Remarcada',
}

export interface Pagamento {
  data: string // AAAA-MM-DD
  valorCentavos: number
}

export interface Pacote {
  id: string
  pacienteId: string
  valorTotalCentavos: number
  qtdSessoes: number
  freqSemanal?: number
  dataVenda: string // AAAA-MM-DD
  pagamentos: Pagamento[]
}

export interface Sessao {
  id: string
  pacienteId: string
  fisioId: string
  pacoteId?: string // ausente = sessão avulsa
  inicio: string // AAAA-MM-DDTHH:mm
  status: StatusSessao
  /** Valor da sessão "congelado" no momento do agendamento. */
  valorSessaoCentavos: number
  /** Comissão do fisio "congelada" no momento do agendamento (0–100). */
  comissaoPct: number
  remarcadaParaId?: string
}

export interface Despesa {
  id: string
  data: string // AAAA-MM-DD
  categoria: string
  valorCentavos: number
}
