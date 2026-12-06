import clsx from 'clsx'
import { Check } from 'lucide-react'
import { CORES_SUGERIDAS, corLegivelComTextoBranco } from '../lib/cor'

export function SeletorCor({ valor, onChange }: { valor: string; onChange: (cor: string) => void }) {
  const legivel = corLegivelComTextoBranco(valor)
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-medium text-slate-700">Cor de destaque</legend>
      <div className="flex flex-wrap items-center gap-2">
        {CORES_SUGERIDAS.map((cor) => (
          <button
            key={cor}
            type="button"
            onClick={() => onChange(cor)}
            aria-label={`Cor ${cor}`}
            aria-pressed={valor.toLowerCase() === cor}
            className="flex size-9 items-center justify-center rounded-full ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            style={{ backgroundColor: cor }}
          >
            {valor.toLowerCase() === cor && <Check className="size-4 text-white" aria-hidden />}
          </button>
        ))}
        <label className="ml-1 flex items-center gap-2 text-sm text-slate-600">
          <input
            type="color"
            value={valor}
            onChange={(e) => onChange(e.target.value)}
            className="size-9 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
            aria-label="Escolher outra cor"
          />
          Outra
        </label>
      </div>
      <p className={clsx('mt-1.5 text-xs', legivel ? 'text-slate-500' : 'text-red-600')}>
        {legivel ? 'Usada em botões, menus e nos relatórios.' : 'Cor clara demais: o texto branco ficaria ilegível. Escolha um tom mais escuro.'}
      </p>
    </fieldset>
  )
}
