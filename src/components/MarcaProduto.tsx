import clsx from 'clsx'
import { COR_PADRAO, NOME_PRODUTO } from '../config/produto'

/** Símbolo do app (pulso). Sempre na cor do produto, independentemente do plano. */
export function SimboloProduto({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={clsx('shrink-0', className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill={COR_PADRAO} />
      <path d="M12 34h10l5-12 9 22 5-10h11" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function MarcaProduto({ escura, className }: { escura?: boolean; className?: string }) {
  return (
    <span className={clsx('flex items-center gap-2.5', className)}>
      <SimboloProduto className="size-8" />
      <span className={clsx('text-base font-bold tracking-tight', escura ? 'text-white' : 'text-slate-900')}>{NOME_PRODUTO}</span>
    </span>
  )
}
