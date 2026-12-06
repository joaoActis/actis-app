import { Copy, Plus, Trash2 } from 'lucide-react'
import { Botao, EntradaNumero } from '../../components/form'
import { ITEM_PRESCRICAO_VAZIO, type ItemPrescricao } from '../../domain/agenda/tipos'
import { useT } from '../../i18n'
import { formatarData } from '../../lib/datas'

const estilo = 'block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-base sm:text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

/** Prescrição estruturada, em linhas como numa planilha. */
export function EditorPrescricao({
  itens,
  onChange,
  anterior,
}: {
  itens: ItemPrescricao[]
  onChange: (itens: ItemPrescricao[]) => void
  anterior?: { data: string; itens: ItemPrescricao[] }
}) {
  const a = useT().agenda
  const alterar = (i: number, parcial: Partial<ItemPrescricao>) => onChange(itens.map((it, j) => (j === i ? { ...it, ...parcial } : it)))
  const remover = (i: number) => onChange(itens.filter((_, j) => j !== i))
  const adicionar = () => onChange([...itens, { ...ITEM_PRESCRICAO_VAZIO }])

  return (
    <div>
      {itens.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{a.nenhumExercicio}</p>
      ) : (
        <ol className="space-y-3">
          {itens.map((it, i) => (
            <li key={i} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-end gap-2">
                <label className="min-w-0 flex-1">
                  <span className="mb-1 block text-xs font-medium text-slate-600">{a.exercicio(i + 1)}</span>
                  <input value={it.exercicio} onChange={(e) => alterar(i, { exercicio: e.target.value })} placeholder={a.exExercicio} className={estilo} maxLength={200} />
                </label>
                <button type="button" onClick={() => remover(i)} aria-label={a.removerExercicio(i + 1)} className="rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <EntradaNumero rotulo={a.series} valor={it.series} onChange={(v) => alterar(i, { series: v == null ? null : Math.round(v) })} min={0} max={100} />
                <label>
                  <span className="mb-1 block text-xs font-medium text-slate-600">{a.repeticoes}</span>
                  <input value={it.repeticoes} onChange={(e) => alterar(i, { repeticoes: e.target.value })} placeholder={a.exRepeticoes} className={estilo} maxLength={50} />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-medium text-slate-600">{a.carga}</span>
                  <input value={it.carga} onChange={(e) => alterar(i, { carga: e.target.value })} placeholder="8 kg" className={estilo} maxLength={50} />
                </label>
                <EntradaNumero rotulo={a.pse} valor={it.pse} onChange={(v) => alterar(i, { pse: v })} min={0} max={10} />
              </div>
              <label className="mt-2 block">
                <span className="mb-1 block text-xs font-medium text-slate-600">{a.observacao}</span>
                <input value={it.obs} onChange={(e) => alterar(i, { obs: e.target.value })} className={estilo} maxLength={500} />
              </label>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Botao variante="secundario" onClick={adicionar}>
          <Plus className="size-4" aria-hidden /> {a.adicionarExercicio}
        </Botao>
        {anterior && (
          <Botao variante="secundario" onClick={() => onChange([...itens, ...anterior.itens.map((x) => ({ ...x }))])}>
            <Copy className="size-4" aria-hidden /> {a.copiarDe(formatarData(anterior.data))}
          </Botao>
        )}
      </div>
    </div>
  )
}
