// Tipos do domínio financeiro. Todos os valores em CENTAVOS (inteiros),
// para evitar erros de arredondamento com números decimais.
// Datas em texto local: 'AAAA-MM-DD' (data) e 'AAAA-MM-DDTHH:mm' (data e hora).

export type StatusSessao =
  | 'agendada'
  | 'realizada'
  | 'falta_cobrada' // falta ou desmarcação que a clínica decidiu cobrar
  | 'falta_nao_cobrada'
  | 'remarcada' // a sessão foi movida; a nova data é outra sessão

// Os nomes exibidos de status, formas de pagamento e categorias ficam em src/i18n/textos/comum.ts.

export type FormaPagamento = 'pix' | 'dinheiro' | 'cartao_credito' | 'cartao_debito' | 'transferencia' | 'outro'
export const FORMAS_PAGAMENTO: FormaPagamento[] = ['pix', 'dinheiro', 'cartao_credito', 'cartao_debito', 'transferencia', 'outro']

/** Dinheiro recebido de um paciente (de um pacote ou de sessões avulsas). */
export interface Pagamento {
  id: string
  pacienteId: string
  pacoteId: string | null
  data: string // AAAA-MM-DD
  valorCentavos: number
}

/** Comissão paga a um fisio (sai do caixa; fica numa conta própria, fora das despesas). */
export interface PagamentoComissao {
  id: string
  fisioId: string
  data: string // AAAA-MM-DD
  valorCentavos: number
}

export interface Pacote {
  id: string
  pacienteId: string
  valorTotalCentavos: number
  qtdSessoes: number
  dataVenda: string // AAAA-MM-DD
}

export interface Sessao {
  id: string
  pacienteId: string
  fisioId: string
  pacoteId?: string | null // ausente/nulo = sessão avulsa
  inicio: string // AAAA-MM-DDTHH:mm
  status: StatusSessao
  /** Valor da sessão "congelado" no momento do agendamento. */
  valorSessaoCentavos: number
  /** Comissão do fisio "congelada" no momento do agendamento (0–100). */
  comissaoPct: number
  remarcadaParaId?: string
}

/** Valores gravados no banco (em português); a tradução para exibir é feita pela chave. */
export const CATEGORIAS_DESPESA =['Aluguel', 'Equipe', 'Materiais e equipamentos', 'Impostos e taxas', 'Marketing', 'Sistemas e assinaturas', 'Contas (luz, água, internet)', 'Outros'] as const

export interface Despesa {
  id: string
  data: string // AAAA-MM-DD
  categoria: string
  valorCentavos: number
}
