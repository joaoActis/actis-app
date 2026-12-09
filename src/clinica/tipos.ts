import type { Timestamp } from 'firebase/firestore'
import type { Plano } from '../config/produto'

export type Papel = 'dono' | 'fisio' | 'secretaria' | 'admin'
/** Funções que a dona/o dono pode dar a um membro (as permissões de cada uma serão definidas depois). */
export const FUNCOES_EQUIPE = ['fisio', 'secretaria', 'admin'] as const satisfies readonly Papel[]

export interface Clinica {
  id: string
  nome: string
  donoUid: string
  corDestaque: string
  diaFechamento: number
  logoUrl: string | null
  /** Ausente em clínicas antigas = 'essencial'. Só a administração do sistema altera. */
  plano?: Plano
  criadoEm: Timestamp | null
}

export interface Membro {
  uid: string
  papel: Papel
  nome: string
  email: string
  ativo: boolean
  /** Registro profissional (ex.: CREFITO), opcional. */
  registro?: string
  /** Comissão sobre as sessões atendidas (0–100). Ausente = 0. */
  comissaoPct?: number
}

export interface DadosClinicaEditaveis {
  nome: string
  corDestaque: string
  diaFechamento: number
}
