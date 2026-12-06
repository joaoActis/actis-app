import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import { EntradaNumero } from '../../components/form'
import { assimetria } from '../../domain/avaliacao/calculos'
import type { ResultadoTeste } from '../../domain/avaliacao/tipos'

function formatar(n: number) {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

function ResultadoQualitativo({ lado, valor, opcoes, onChange }: { lado: string; valor: string | null | undefined; opcoes: [string, string]; onChange: (v: string | null) => void }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-slate-600">Lado {lado}</div>
      <div className="flex gap-1" role="radiogroup" aria-label={`Resultado lado ${lado}`}>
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
            {op}
          </button>
        ))}
      </div>
    </div>
  )
}

export function LinhaTeste({ teste, onChange, onRemover }: { teste: ResultadoTeste; onChange: (t: ResultadoTeste) => void; onRemover: () => void }) {
  const alterar = (parcial: Partial<ResultadoTeste>) => onChange({ ...teste, ...parcial })
  const a = teste.tipo === 'bilateral' ? assimetria(teste.d, teste.e, teste.melhor) : null

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="font-medium">{teste.nome}</div>
        <button type="button" onClick={onRemover} aria-label={`Remover ${teste.nome}`} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600">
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
              <EntradaNumero rotulo="Dor 0–10" valor={lado === 'D' ? teste.dorD : teste.dorE} min={0} max={10} onChange={(v) => alterar(lado === 'D' ? { dorD: v } : { dorE: v })} />
            </div>
          ))}
        </div>
      )}

      {teste.tipo === 'bilateral' && (
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[8rem_8rem_1fr]">
          <EntradaNumero rotulo="Direito" sufixo={teste.unidade} valor={teste.d} onChange={(v) => alterar({ d: v })} />
          <EntradaNumero rotulo="Esquerdo" sufixo={teste.unidade} valor={teste.e} onChange={(v) => alterar({ e: v })} />
          <div className="col-span-2 text-sm sm:col-span-1" aria-live="polite">
            {a ? (
              <span className={clsx('inline-flex flex-wrap items-center gap-x-2 rounded-lg px-2.5 py-2', a.alerta ? 'bg-red-50 text-red-800' : 'bg-slate-100 text-slate-700')}>
                <span>Diferença {formatar(a.diferenca)} {teste.unidade}</span>
                <span className="font-semibold">Déficit {formatar(a.deficitPct)}%</span>
                {a.ladoPior && <span>· lado {a.ladoPior === 'D' ? 'direito' : 'esquerdo'} pior</span>}
              </span>
            ) : (
              <span className="text-xs text-slate-400">Preencha os dois lados para ver o déficit.</span>
            )}
          </div>
        </div>
      )}

      {teste.tipo === 'unico' && <EntradaNumero rotulo="Resultado" sufixo={teste.unidade} valor={teste.valor} onChange={(v) => alterar({ valor: v })} className="max-w-40" />}

      <input
        type="text"
        value={teste.obs ?? ''}
        onChange={(e) => alterar({ obs: e.target.value })}
        placeholder="Observação (opcional)"
        aria-label={`Observação de ${teste.nome}`}
        maxLength={500}
        className="mt-3 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
    </div>
  )
}
