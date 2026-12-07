import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import { EntradaNumero } from '../../components/form'
import { assimetria } from '../../domain/avaliacao/calculos'
import type { ResultadoTeste } from '../../domain/avaliacao/tipos'
import { useT } from '../../i18n'
import { formatarNumero, nomeTeste, nomeUnidade, nomeValor } from './rotulos'

function ResultadoQualitativo({ lado, valor, opcoes, onChange }: { lado: string; valor: string | null | undefined; opcoes: [string, string]; onChange: (v: string | null) => void }) {
  const av = useT().avaliacao
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-slate-600">{av.lado(lado)}</div>
      <div className="flex gap-1" role="radiogroup" aria-label={av.resultadoLado(lado)}>
        {opcoes.map((op, i) => (
          <button
            key={op}
            type="button"
            role="radio"
            aria-checked={valor === op}
            onClick={() => onChange(valor === op ? null : op)}
            className={clsx(
              'flex-1 rounded-lg border px-2 py-2 text-sm font-medium',
              valor === op
                ? i === 0
                  ? 'border-red-300 bg-red-50 text-red-800'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50',
            )}
          >
            {nomeValor(op)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function LinhaTeste({
  teste,
  referencias,
  onChange,
  onRemover,
}: {
  teste: ResultadoTeste
  /** Referência e faixa de risco atuais da biblioteca (vazias = não mostra). */
  referencias?: { referencia: string; faixaRisco: string }
  onChange: (t: ResultadoTeste) => void
  onRemover: () => void
}) {
  const av = useT().avaliacao
  const alterar = (parcial: Partial<ResultadoTeste>) => onChange({ ...teste, ...parcial })
  const a = teste.tipo === 'bilateral' ? assimetria(teste.d, teste.e, teste.melhor) : null
  const nome = nomeTeste(teste)
  const unidade = nomeUnidade(teste.unidade)

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="font-medium">{nome}</div>
          {(referencias?.referencia || referencias?.faixaRisco) && (
            <div className="mt-0.5 text-xs text-slate-500">
              {referencias.referencia && <span>{av.refCurta} {referencias.referencia}</span>}
              {referencias.referencia && referencias.faixaRisco && <span className="mx-1.5 text-slate-300">·</span>}
              {referencias.faixaRisco && <span>{av.faixaRisco}: {referencias.faixaRisco}</span>}
            </div>
          )}
        </div>
        <button type="button" onClick={onRemover} aria-label={av.remover(nome)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600">
          <Trash2 className="size-4" />
        </button>
      </div>

      {teste.tipo === 'qualitativo' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(['D', 'E'] as const).map((lado) => (
            <div key={lado} className="grid grid-cols-[1fr_5rem] items-end gap-2">
              <ResultadoQualitativo
                lado={lado}
                valor={lado === 'D' ? teste.resultadoD : teste.resultadoE}
                opcoes={teste.opcoes ?? ['Positivo', 'Negativo']}
                onChange={(v) => alterar(lado === 'D' ? { resultadoD: v } : { resultadoE: v })}
              />
              <EntradaNumero rotulo={av.dor010} valor={lado === 'D' ? teste.dorD : teste.dorE} min={0} max={10} onChange={(v) => alterar(lado === 'D' ? { dorD: v } : { dorE: v })} />
            </div>
          ))}
        </div>
      )}

      {teste.tipo === 'bilateral' && (
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[8rem_8rem_1fr]">
          <EntradaNumero rotulo={av.direito} sufixo={unidade} valor={teste.d} onChange={(v) => alterar({ d: v })} />
          <EntradaNumero rotulo={av.esquerdo} sufixo={unidade} valor={teste.e} onChange={(v) => alterar({ e: v })} />
          <div className="col-span-2 text-sm sm:col-span-1" aria-live="polite">
            {a ? (
              <span className={clsx('inline-flex flex-wrap items-center gap-x-2 rounded-lg px-2.5 py-2', a.alerta ? 'bg-red-50 text-red-800' : 'bg-slate-100 text-slate-700')}>
                <span>{av.diferenca} {formatarNumero(a.diferenca)} {unidade}</span>
                <span className="font-semibold">{av.deficit} {formatarNumero(a.deficitPct)}%</span>
                {a.ladoPior && <span>{av.ladoPior(a.ladoPior === 'D')}</span>}
              </span>
            ) : (
              <span className="text-xs text-slate-400">{av.preenchaLados}</span>
            )}
          </div>
        </div>
      )}

      {teste.tipo === 'unico' && <EntradaNumero rotulo={av.resultado} sufixo={unidade} valor={teste.valor} onChange={(v) => alterar({ valor: v })} className="max-w-40" />}

      <input
        type="text"
        value={teste.obs ?? ''}
        onChange={(e) => alterar({ obs: e.target.value })}
        placeholder={av.observacaoOpcional}
        aria-label={av.observacaoDe(nome)}
        maxLength={500}
        className="mt-3 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
    </div>
  )
}
