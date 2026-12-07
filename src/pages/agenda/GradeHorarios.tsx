import clsx from 'clsx'
import { useEffect, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { ESTILO_STATUS } from '../../agenda/status'
import { posicionarNoDia } from '../../domain/agenda/calculos'
import { hora, minutosDoDia, nomeDiaCurto, somarMinutos } from '../../domain/agenda/datas'
import type { FasePlanejamento, SessaoAgenda } from '../../domain/agenda/tipos'
import { faseNaData } from '../../domain/agenda/calculos'
import { useT } from '../../i18n'
import { hoje } from '../../lib/datas'

const ALTURA_HORA = 56 // px

function agoraMinutos() {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

/** Visão de dia ou semana: colunas por dia com a grade de horários. */
export function GradeHorarios({
  dias,
  sessoes,
  fases,
  onNovaSessao,
  onAbrirDia,
}: {
  dias: string[]
  sessoes: SessaoAgenda[]
  fases: FasePlanejamento[]
  onNovaSessao: (data: string, horario: string) => void
  onAbrirDia: (data: string) => void
}) {
  const t = useT()
  const [agora, setAgora] = useState(agoraMinutos)
  useEffect(() => {
    const relogio = setInterval(() => setAgora(agoraMinutos()), 60_000)
    return () => clearInterval(relogio)
  }, [])

  // Janela de 6h às 22h, ampliada se houver sessões fora dela.
  const minIni = Math.min(6 * 60, ...sessoes.map((s) => minutosDoDia(s.inicio)))
  const maxFim = Math.max(22 * 60, ...sessoes.map((s) => minutosDoDia(s.inicio) + s.duracaoMin))
  const horaIni = Math.floor(minIni / 60)
  const horaFim = Math.min(24, Math.ceil(maxFim / 60))
  const horas = Array.from({ length: horaFim - horaIni }, (_, i) => horaIni + i)
  const dataHoje = hoje()
  const semana = dias.length > 1

  function clicarColuna(ev: MouseEvent<HTMLDivElement>, data: string) {
    if ((ev.target as HTMLElement).closest('a')) return
    const y = ev.clientY - ev.currentTarget.getBoundingClientRect().top
    const minutos = horaIni * 60 + Math.floor((y / ALTURA_HORA) * 2) * 30
    onNovaSessao(data, `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`)
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <div className={clsx(semana && 'min-w-[720px]')}>
        {/* Cabeçalho dos dias */}
        <div className="sticky top-0 z-[2] grid border-b border-slate-200 bg-white" style={{ gridTemplateColumns: `3.5rem repeat(${dias.length}, minmax(0, 1fr))` }}>
          <div />
          {dias.map((d) => {
            const fase = faseNaData(fases, d)
            return (
              <div key={d} className="border-l border-slate-100 px-1 py-2 text-center">
                <button type="button" onClick={() => onAbrirDia(d)} aria-label={t.agenda.abrirDia(`${nomeDiaCurto(d)} ${Number(d.slice(8))}`)} className="mx-auto flex flex-col items-center rounded-lg px-2 py-0.5 hover:bg-slate-100">
                  <span className="text-xs text-slate-500">{nomeDiaCurto(d)}</span>
                  <span className={clsx('text-lg font-semibold leading-tight', d === dataHoje && 'flex size-8 items-center justify-center rounded-full bg-brand text-on-brand')}>
                    {Number(d.slice(8))}
                  </span>
                </button>
                {fase && <div className="mt-1 truncate rounded bg-violet-50 px-1 py-0.5 text-[11px] text-violet-800" title={t.agenda.fase(fase.nome)}>{fase.nome}</div>}
              </div>
            )
          })}
        </div>

        {/* Grade */}
        <div className="grid" style={{ gridTemplateColumns: `3.5rem repeat(${dias.length}, minmax(0, 1fr))` }}>
          <div>
            {horas.map((h) => (
              <div key={h} className="relative text-right text-[11px] text-slate-400" style={{ height: ALTURA_HORA }}>
                <span className="absolute -top-2 right-2">{String(h).padStart(2, '0')}:00</span>
              </div>
            ))}
          </div>
          {dias.map((d) => {
            const doDia = sessoes.filter((s) => s.inicio.startsWith(d))
            return (
              <div
                key={d}
                className="relative cursor-pointer border-l border-slate-100"
                style={{ height: horas.length * ALTURA_HORA }}
                onClick={(ev) => clicarColuna(ev, d)}
                role="presentation"
              >
                {horas.map((h, i) => (
                  <div key={h} className="absolute inset-x-0 border-t border-slate-100" style={{ top: i * ALTURA_HORA }} aria-hidden />
                ))}
                {d === dataHoje && agora >= horaIni * 60 && agora <= horaFim * 60 && (
                  <div className="pointer-events-none absolute inset-x-0 z-[1] border-t-2 border-red-500" style={{ top: ((agora - horaIni * 60) / 60) * ALTURA_HORA }} aria-hidden />
                )}
                {posicionarNoDia(doDia).map(({ evento: s, coluna, colunas }) => {
                  const topo = ((minutosDoDia(s.inicio) - horaIni * 60) / 60) * ALTURA_HORA
                  const altura = Math.max((s.duracaoMin / 60) * ALTURA_HORA - 2, 22)
                  const estilo = ESTILO_STATUS[s.status]
                  const Icone = estilo.icone
                  return (
                    <Link
                      key={s.id}
                      to={`/agenda/sessoes/${s.id}`}
                      className={clsx('absolute z-[1] overflow-hidden rounded-md border px-1.5 py-1 text-xs shadow-sm hover:z-[3] hover:shadow-md', estilo.bloco)}
                      style={{ top: topo + 1, height: altura, left: `calc(${(coluna / colunas) * 100}% + 2px)`, width: `calc(${100 / colunas}% - 4px)` }}
                      title={`${hora(s.inicio)}–${hora(somarMinutos(s.inicio, s.duracaoMin))} · ${s.pacienteNome} · ${t.comum.status[s.status]}`}
                    >
                      <span className="flex items-center gap-1 font-medium">
                        <Icone className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">{s.pacienteNome}</span>
                      </span>
                      {altura > 34 && <span className="block truncate opacity-80">{hora(s.inicio)}–{hora(somarMinutos(s.inicio, s.duracaoMin))}</span>}
                      <span className="sr-only">{t.comum.status[s.status]}</span>
                    </Link>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
