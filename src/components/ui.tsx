import clsx from 'clsx'
import type { ReactNode } from 'react'
import { t } from '../i18n'

export function TituloPagina({ titulo, descricao, acoes }: { titulo: string; descricao?: string; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-slate-500">{descricao}</p>}
      </div>
      {acoes}
    </div>
  )
}

export function Cartao({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('rounded-xl border border-slate-200 bg-white p-5', className)}>{children}</div>
}

export function Indicador({ rotulo, valor, detalhe, destaque }: { rotulo: string; valor: string; detalhe?: string; destaque?: boolean }) {
  return (
    <Cartao>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{rotulo}</div>
      <div className={clsx('mt-2 text-2xl font-semibold tabular-nums', destaque && 'text-brand-texto')}>{valor}</div>
      {detalhe && <div className="mt-1 text-xs text-slate-500">{detalhe}</div>}
    </Cartao>
  )
}

export function EmConstrucao({ fase, itens }: { fase: string; itens: string[] }) {
  return (
    <Cartao className="border-dashed">
      <div className="text-sm font-medium text-slate-700">{t().comum.emConstrucao(fase)}</div>
      <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
        {itens.map((i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
            {i}
          </li>
        ))}
      </ul>
    </Cartao>
  )
}
