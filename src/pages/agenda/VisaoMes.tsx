import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { ESTILO_STATUS } from '../../agenda/status'
import { faseNaData } from '../../domain/agenda/calculos'
import { diasSemanaCurtos, gradeDoMes, hora } from '../../domain/agenda/datas'
import type { FasePlanejamento, SessaoAgenda } from '../../domain/agenda/tipos'
import { useT } from '../../i18n'
import { hoje } from '../../lib/datas'

const MAX_VISIVEIS = 3

export function VisaoMes({
  mes,
  sessoes,
  fases,
  onAbrirDia,
  onNovaSessao,
}: {
  mes: string
  sessoes: SessaoAgenda[]
  fases: FasePlanejamento[]
  onAbrirDia: (data: string) => void
  onNovaSessao: (data: string, horario: string) => void
}) {
  const t = useT()
  const dataHoje = hoje()
  const curtos = diasSemanaCurtos()
  const CABECALHO = [...curtos.slice(1), curtos[0]] // Seg … Dom
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="grid grid-cols-7 border-b border-slate-200 text-center text-xs font-medium text-slate-500">
        {CABECALHO.map((d) => <div key={d} className="py-2">{d}</div>)}
      </div>
      {gradeDoMes(mes).map((semana) => (
        <div key={semana[0]} className="grid grid-cols-7 border-b border-slate-100 last:border-b-0">
          {semana.map((d) => {
            const doDia = sessoes.filter((s) => s.inicio.startsWith(d))
            const fase = faseNaData(fases, d)
            const foraDoMes = !d.startsWith(mes)
            return (
              <div
                key={d}
                className={clsx('min-h-24 cursor-pointer border-l border-slate-100 p-1 first:border-l-0 sm:min-h-28', foraDoMes && 'bg-slate-50/70')}
                onClick={(ev) => {
                  if (!(ev.target as HTMLElement).closest('a,button')) onNovaSessao(d, '08:00')
                }}
                role="presentation"
              >
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => onAbrirDia(d)}
                    aria-label={t.agenda.abrirDia(String(Number(d.slice(8))))}
                    className={clsx(
                      'flex size-7 items-center justify-center rounded-full text-sm hover:bg-slate-100',
                      d === dataHoje ? 'bg-brand font-semibold text-on-brand hover:bg-brand-hover' : foraDoMes ? 'text-slate-400' : 'text-slate-700',
                    )}
                  >
                    {Number(d.slice(8))}
                  </button>
                  {fase && <span className="size-2 shrink-0 rounded-full bg-violet-400" title={t.agenda.fase(fase.nome)} aria-label={t.agenda.fase(fase.nome)} />}
                </div>
                <ul className="mt-0.5 space-y-0.5">
                  {doDia.slice(0, MAX_VISIVEIS).map((s) => {
                    const Icone = ESTILO_STATUS[s.status].icone
                    return (
                      <li key={s.id}>
                        <Link
                          to={`/agenda/sessoes/${s.id}`}
                          className={clsx('flex items-center gap-1 truncate rounded border px-1 py-0.5 text-[11px] leading-tight', ESTILO_STATUS[s.status].bloco)}
                          title={`${hora(s.inicio)} · ${s.pacienteNome} · ${t.comum.status[s.status]}`}
                        >
                          <Icone className="size-3 shrink-0" aria-hidden />
                          <span className="hidden tabular-nums sm:inline">{hora(s.inicio)}</span>
                          <span className="truncate">{s.pacienteNome.split(' ')[0]}</span>
                        </Link>
                      </li>
                    )
                  })}
                  {doDia.length > MAX_VISIVEIS && (
                    <li>
                      <button type="button" onClick={() => onAbrirDia(d)} className="px-1 text-[11px] font-medium text-slate-600 hover:underline">
                        {t.agenda.mais(doDia.length - MAX_VISIVEIS)}
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
