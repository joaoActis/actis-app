import { contarExercicios, prescricaoDaSessao, type ExercicioBloco } from '../../domain/agenda/prescricao'
import type { SessaoAgenda } from '../../domain/agenda/tipos'
import { localeAtual, useT } from '../../i18n'

/** "4 × 8 · 94 kg" — só o que foi preenchido. */
export function parametrosExercicio(e: ExercicioBloco): string {
  const volume = [e.series != null ? String(e.series) : '', e.repeticoes].filter(Boolean).join(' × ')
  const carga = e.cargaKg ? `${e.cargaKg.toLocaleString(localeAtual())} kg` : ''
  return [volume, carga].filter(Boolean).join(' · ')
}

/** Resumo (só leitura) do registro da sessão: tipo, objetivo, observações e prescrição. */
export function ResumoPrescricao({ sessao }: { sessao: SessaoAgenda }) {
  const a = useT().agenda
  const p = prescricaoDaSessao(sessao, a.prescricao)
  const temBlocos = contarExercicios(p.blocos) > 0
  const temTexto = !!p.texto.trim()
  const vazio = !sessao.objetivo && !sessao.observacoes && !temBlocos && !temTexto

  if (vazio) return <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{a.nenhumaPrescricao}</p>

  return (
    <div className="space-y-3 text-sm">
      {(sessao.tipoSessao || sessao.objetivo) && (
        <div className="flex flex-wrap items-center gap-2">
          {sessao.tipoSessao && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{a.tiposSessao[sessao.tipoSessao]}</span>}
          {sessao.objetivo && (
            <span>
              <span className="text-slate-500">{a.objetivoDia}:</span> <strong className="font-medium">{sessao.objetivo}</strong>
            </span>
          )}
        </div>
      )}
      {sessao.observacoes && <p className="whitespace-pre-wrap text-slate-700">{sessao.observacoes}</p>}

      {p.modo === 'texto' && temTexto ? (
        <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-slate-800">{p.texto}</p>
      ) : (
        temBlocos && (
          <div className="grid gap-3 sm:grid-cols-2">
            {p.blocos.map((b) => (
              <section key={b.id} className="rounded-lg border border-slate-200 p-3">
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-brand-texto">{b.nome || a.bloco}</h3>
                <ul className="space-y-1">
                  {b.exercicios.map((e) => (
                    <li key={e.id} className="flex justify-between gap-3">
                      <span className="min-w-0">{e.nome}</span>
                      <span className="shrink-0 tabular-nums text-slate-600">{parametrosExercicio(e)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )
      )}
    </div>
  )
}
