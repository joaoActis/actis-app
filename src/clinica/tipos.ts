import type { Timestamp } from 'firebase/firestore'

export type Papel = 'dono' | 'fisio'

export interface Clinica {
  id: string
  nome: string
  donoUid: string
  corDestaque: string
  diaFechamento: number
  logoUrl: string | null
  criadoEm: Timestamp | null
}

export interface Membro {
  uid: string
  papel: Papel
  nome: string
  email: string
  ativo: boolean
}

export interface DadosClinicaEditaveis {
  nome: string
  corDestaque: string
  diaFechamento: number
}
