import clsx from 'clsx'
import { X } from 'lucide-react'
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { t } from '../i18n'
import { separadorDecimal } from '../i18n/idioma'

export const estiloEntrada =
  'block w-full rounded-lg border bg-white px-3 py-2.5 text-base sm:text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

/** `destaque`: rótulo como subtítulo (texto longo dentro de um cartão com vários campos, como na avaliação). */
export function AreaTexto({ rotulo, className, destaque, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo: string; destaque?: boolean }) {
  const id = useId()
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={clsx('block', destaque ? 'mb-2 border-l-[3px] border-brand pl-2 text-sm font-semibold leading-snug text-slate-900' : 'mb-1.5 text-sm font-medium text-slate-700')}
      >
        {rotulo}
      </label>
      <textarea id={id} rows={3} {...props} className={clsx(estiloEntrada, 'border-slate-300')} />
    </div>
  )
}

export function Selecao({
  rotulo,
  opcoes,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string; opcoes: (string | { valor: string; rotulo: string })[] }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">{rotulo}</label>
      <select id={id} {...props} className={clsx(estiloEntrada, 'border-slate-300')}>
        {opcoes.map((o) => {
          const { valor, rotulo: r } = typeof o === 'string' ? { valor: o, rotulo: o || '—' } : o
          return <option key={valor} value={valor}>{r}</option>
        })}
      </select>
    </div>
  )
}

/**
 * Número que aceita vírgula ou ponto (teclado numérico de celular brasileiro).
 * `valor` nulo = vazio.
 */
export function EntradaNumero({
  valor,
  onChange,
  rotulo,
  sufixo,
  className,
  min,
  max,
}: {
  valor: number | null | undefined
  onChange: (v: number | null) => void
  rotulo: string
  sufixo?: string
  className?: string
  min?: number
  max?: number
}) {
  const id = useId()
  const [texto, setTexto] = useState(valor == null ? '' : String(valor).replace('.', separadorDecimal()))
  const ultimo = useRef(valor)
  useEffect(() => {
    if (valor !== ultimo.current) {
      ultimo.current = valor
      setTexto(valor == null ? '' : String(valor).replace('.', separadorDecimal()))
    }
  }, [valor])

  function alterar(t: string) {
    const limpo = t.replace(/[^\d,.-]/g, '')
    setTexto(limpo)
    const n = limpo === '' ? null : Number(limpo.replace(',', '.'))
    const final = n == null || Number.isNaN(n) ? null : Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))
    ultimo.current = final
    onChange(final)
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">{rotulo}</label>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={texto}
          onChange={(e) => alterar(e.target.value)}
          className={clsx(estiloEntrada, 'border-slate-300 tabular-nums', sufixo && 'pr-12')}
        />
        {sufixo && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">{sufixo}</span>}
      </div>
    </div>
  )
}

/** Valor em reais (aceita vírgula); trabalha em centavos. */
export function EntradaDinheiro({
  centavos,
  onChange,
  rotulo,
  className,
}: {
  centavos: number | null
  onChange: (centavos: number | null) => void
  rotulo: string
  className?: string
}) {
  const id = useId()
  const sep = separadorDecimal()
  const formatar = (c: number | null) => (c == null ? '' : (c / 100).toFixed(2).replace('.', sep))
  const [texto, setTexto] = useState(formatar(centavos))
  const ultimo = useRef(centavos)
  useEffect(() => {
    if (centavos !== ultimo.current) {
      ultimo.current = centavos
      setTexto(formatar(centavos))
    }
  }, [centavos])

  function alterar(t: string) {
    const limpo = t.replace(/[^\d,.]/g, '')
    setTexto(limpo)
    // pt/es: "2.040,50" → 2040.50 ; "2040.5" → 2040.5 · en: "2,040.50" → 2040.50
    const normal = sep === ',' ? (limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo) : limpo.replace(/,/g, '')
    const n = normal === '' ? null : Number(normal)
    const c = n == null || Number.isNaN(n) ? null : Math.round(n * 100)
    ultimo.current = c
    onChange(c)
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">{rotulo}</label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">R$</span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={texto}
          onChange={(e) => alterar(e.target.value)}
          onBlur={() => setTexto(formatar(ultimo.current))}
          placeholder={`0${sep}00`}
          className={clsx(estiloEntrada, 'border-slate-300 pl-10 tabular-nums')}
        />
      </div>
    </div>
  )
}

/** Janela sobreposta (fecha com Esc ou no X). */
export function Modal({ aberto, onFechar, titulo, children, largura = 'max-w-2xl' }: { aberto: boolean; onFechar: () => void; titulo: string; children: ReactNode; largura?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const abertoRef = useRef(aberto)
  useEffect(() => {
    abertoRef.current = aberto
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])
  return (
    <dialog
      ref={ref}
      // Quem decide fechar é quem abriu (pode pedir confirmação): o Esc só avisa.
      onClose={() => abertoRef.current && onFechar()}
      onCancel={(e) => {
        e.preventDefault()
        onFechar()
      }}
      className={clsx('m-auto w-[calc(100%-1.5rem)] rounded-2xl border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/40', largura)}
    >
      {aberto && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold">{titulo}</h2>
            <button type="button" onClick={onFechar} aria-label={t().comum.acoes.fechar} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  )
}

export function Botao({
  variante = 'primario',
  carregando,
  className,
  children,
  disabled,
  type = 'button', // só envia o formulário quando pedido explicitamente (type="submit")
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: 'primario' | 'secundario' | 'texto'; carregando?: boolean }) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || carregando}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        variante === 'primario' && 'bg-brand text-on-brand hover:bg-brand-hover',
        variante === 'secundario' && 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
        variante === 'texto' && 'text-brand-texto hover:underline px-1',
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

export function Carregando({ texto = t().comum.carregando }: { texto?: string }) {
  return (
    <div className="flex h-full min-h-60 items-center justify-center gap-3 text-sm text-slate-500" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand" aria-hidden />
      {texto}
    </div>
  )
}
