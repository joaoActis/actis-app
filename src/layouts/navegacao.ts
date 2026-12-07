import { CalendarDays, Home, Library, Settings, Users, Wallet, FileText, type LucideIcon } from 'lucide-react'
import type { Dicionario } from '../i18n'

export interface ItemNav {
  para: string
  /** Chave do nome em comum.nav (traduzido). */
  chave: Exclude<keyof Dicionario['comum']['nav'], 'principal'>
  icone: LucideIcon
  /** Aparece na barra inferior do celular. */
  noCelular: boolean
}

export const ITENS_NAV: ItemNav[] = [
  { para: '/', chave: 'inicio', icone: Home, noCelular: true },
  { para: '/agenda', chave: 'agenda', icone: CalendarDays, noCelular: true },
  { para: '/pacientes', chave: 'pacientes', icone: Users, noCelular: true },
  { para: '/biblioteca', chave: 'biblioteca', icone: Library, noCelular: false },
  { para: '/financeiro', chave: 'financeiro', icone: Wallet, noCelular: true },
  { para: '/relatorios', chave: 'relatorios', icone: FileText, noCelular: false },
  { para: '/configuracoes', chave: 'ajustes', icone: Settings, noCelular: true },
]
