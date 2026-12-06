import clsx from 'clsx'
import { CalendarClock, CheckCircle2, CircleDashed, Repeat2, XCircle, type LucideIcon } from 'lucide-react'
import { ROTULO_STATUS } from '../domain/financeiro/tipos'
import type { StatusSessao } from '../domain/agenda/tipos'

/**
 * Aparência de cada status. Cor sempre acompanhada de ícone e texto (nunca só cor).
 * Verde = feito · âmbar = falta cobrada · cinza = não aconteceu.
 */
export const ESTILO_STATUS: Record<StatusSessao, { icone: LucideIcon; bloco: string; chip: string }> = {
  agendada: { icone: CalendarClock, bloco: 'border-brand/40 bg-brand-soft text-brand-strong', chip: 'bg-brand-soft text-brand-strong' },
  realizada: { icone: CheckCircle2, bloco: 'border-emerald-300 bg-emerald-50 text-emerald-900', chip: 'bg-emerald-50 text-emerald-800' },
  falta_cobrada: { icone: XCircle, bloco: 'border-amber-300 bg-amber-50 text-amber-900', chip: 'bg-amber-50 text-amber-800' },
  falta_nao_cobrada: { icone: CircleDashed, bloco: 'border-slate-300 bg-slate-100 text-slate-600', chip: 'bg-slate-100 text-slate-700' },
  remarcada: { icone: Repeat2, bloco: 'border-slate-200 bg-white text-slate-400 line-through', chip: 'bg-slate-100 text-slate-600' },
}

export const ORDEM_STATUS: StatusSessao[] = ['agendada', 'realizada', 'falta_cobrada', 'falta_nao_cobrada']

export function ChipStatus({ status, className }: { status: StatusSessao; className?: string }) {
  const { icone: Icone, chip } = ESTILO_STATUS[status]
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', chip, className)}>
      <Icone className="size-3.5" aria-hidden />
      {ROTULO_STATUS[status]}
    </span>
  )
}
