import type { Timestamp } from 'firebase/firestore'
import type { Plano } from '../config/produto'

export type Papel = 'dono' | 'fisio'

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
  /** Comissão sobre as sessões atendidas (0–100). Ausente = 0. */
  comissaoPct?: number
}

export interface DadosClinicaEditaveis {
  nome: string
  corDestaque: string
  diaFechamento: number
}
