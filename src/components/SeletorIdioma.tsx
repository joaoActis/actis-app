import clsx from 'clsx'
import { Languages } from 'lucide-react'
import { IDIOMAS, useIdioma, useT, type Idioma } from '../i18n'

/** Escolha do idioma do app (fica salvo neste aparelho). */
export function SeletorIdioma({ className, compacto }: { className?: string; compacto?: boolean }) {
  const { idioma, mudarIdioma } = useIdioma()
  const t = useT()
  return (
    <label className={clsx('inline-flex items-center gap-2 text-sm text-slate-600', className)}>
      <Languages className="size-4 text-slate-400" aria-hidden />
      <span className={compacto ? 'sr-only' : 'font-medium text-slate-700'}>{t.acesso.idioma}</span>
      <select
        value={idioma}
        onChange={(e) => mudarIdioma(e.target.value as Idioma)}
        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      >
        {IDIOMAS.map((i) => (
          <option key={i.codigo} value={i.codigo} lang={i.locale}>
            {i.nome}
          </option>
        ))}
      </select>
    </label>
  )
}
