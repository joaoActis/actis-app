import type { StatusSessao } from '../financeiro/tipos'
import type { BlocoPrescricao, ModoPrescricao, TipoSessao } from './prescricao'

export type { StatusSessao }

export interface ItemPrescricao {
  exercicio: string
  series: number | null
  repeticoes: string // texto livre: "12", "10-12", "30s"
  carga: string // texto livre: "10 kg", "elástico vermelho"
  pse: number | null // 0–10
  obs: string
}

export interface SessaoAgenda {
  id: string
  pacienteId: string
  pacienteNome: string
  fisioId: string
  inicio: string // AAAA-MM-DDTHH:mm
  duracaoMin: number
  status: StatusSessao
  evolucaoTexto: string
  /** Formato antigo (lista simples). Sessões novas gravam em `prescricaoBlocos`/`prescricaoTexto`. */
  prescricao: ItemPrescricao[]
  tipoSessao?: TipoSessao
  objetivo?: string
  observacoes?: string
  prescricaoModo?: ModoPrescricao
  prescricaoBlocos?: BlocoPrescricao[]
  prescricaoTexto?: string
  dorAntes: number | null // 0–10
  dorDepois: number | null // 0–10
  pse: number | null // percepção de esforço da sessão, 0–10
  remarcadaDeId?: string | null
  remarcadaParaId?: string | null
  pacoteId?: string | null
  /** Valor congelado no agendamento (centavos). Ausente = 0. */
  valorSessaoCentavos?: number
  /** Comissão do fisio congelada no agendamento (0–100). Ausente = 0. */
  comissaoPct?: number
}

export interface FasePlanejamento {
  id: string
  nome: string
  inicio: string // AAAA-MM-DD
  fim: string // AAAA-MM-DD
  objetivos: string
}

export interface Planejamento {
  metaCurto: string
  metaMedio: string
  metaLongo: string
  fases: FasePlanejamento[]
}

export const PLANEJAMENTO_VAZIO: Planejamento = { metaCurto: '', metaMedio: '', metaLongo: '', fases: [] }

export const ITEM_PRESCRICAO_VAZIO: ItemPrescricao = { exercicio: '', series: null, repeticoes: '', carga: '', pse: null, obs: '' }
