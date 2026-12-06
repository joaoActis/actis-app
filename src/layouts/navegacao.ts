import { CalendarDays, Home, Settings, Users, Wallet, FileText, type LucideIcon } from 'lucide-react'

export interface ItemNav {
  para: string
  rotulo: string
  icone: LucideIcon
  /** Aparece na barra inferior do celular. */
  noCelular: boolean
}

export const ITENS_NAV: ItemNav[] = [
  { para: '/', rotulo: 'Início', icone: Home, noCelular: true },
  { para: '/agenda', rotulo: 'Agenda', icone: CalendarDays, noCelular: true },
  { para: '/pacientes', rotulo: 'Pacientes', icone: Users, noCelular: true },
  { para: '/financeiro', rotulo: 'Financeiro', icone: Wallet, noCelular: true },
  { para: '/relatorios', rotulo: 'Relatórios', icone: FileText, noCelular: false },
  { para: '/configuracoes', rotulo: 'Ajustes', icone: Settings, noCelular: true },
]
