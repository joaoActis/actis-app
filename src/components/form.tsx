import clsx from 'clsx'
import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'

export function Botao({
  variante = 'primario',
  carregando,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'primario' | 'secundario' | 'texto'; carregando?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || carregando}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        variante === 'primario' && 'bg-brand text-white hover:bg-brand-strong',
        variante === 'secundario' && 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
        variante === 'texto' && 'text-brand hover:underline px-1',
        className,
      )}
    >
      {carregando && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  )
}

interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string
  erro?: string
  ajuda?: ReactNode
}

export const Campo = forwardRef<HTMLInputElement, PropsCampo>(function Campo({ rotulo, erro, ajuda, className, ...props }, ref) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {rotulo}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={!!erro}
        aria-describedby={erro || ajuda ? `${id}-msg` : undefined}
        {...props}
        className={clsx(
          'block w-full rounded-lg border bg-white px-3 py-2.5 text-base sm:text-sm',
          'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20',
          erro ? 'border-red-400' : 'border-slate-300',
        )}
      />
      {(erro || ajuda) && (
        <p id={`${id}-msg`} className={clsx('mt-1.5 text-xs', erro ? 'text-red-600' : 'text-slate-500')}>
          {erro ?? ajuda}
        </p>
      )}
    </div>
  )
})

export function Alerta({ tipo = 'erro', children }: { tipo?: 'erro' | 'sucesso' | 'info'; children: ReactNode }) {
  return (
    <div
      role={tipo === 'erro' ? 'alert' : 'status'}
      className={clsx(
        'rounded-lg border px-3 py-2.5 text-sm',
        tipo === 'erro' && 'border-red-200 bg-red-50 text-red-800',
        tipo === 'sucesso' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
        tipo === 'info' && 'border-slate-200 bg-slate-50 text-slate-700',
      )}
    >
      {children}
    </div>
  )
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="flex h-full min-h-60 items-center justify-center gap-3 text-sm text-slate-500" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand" aria-hidden />
      {texto}
    </div>
  )
}
