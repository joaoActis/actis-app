import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSessoesPeriodo } from '../../agenda/hooks'
import { caminhoPlanejamento } from '../../agenda/servicoAgenda'
import { ESTILO_STATUS } from '../../agenda/status'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao } from '../../components/form'
import { adicionarDias, adicionarMeses, diasDaSemana, gradeDoMes, inicioDaSemana, nomeDiaLongo, nomeMes } from '../../domain/agenda/datas'
import type { Planejamento } from '../../domain/agenda/tipos'
import { ROTULO_STATUS } from '../../domain/financeiro/tipos'
import { hoje } from '../../lib/datas'
import { useColecao, useDocumento } from '../../lib/useFirestore'
import { caminhoPacientes } from '../../pacientes/servicoPacientes'
import type { Paciente } from '../../pacientes/tipos'
import { GradeHorarios } from './GradeHorarios'
import { ModalAgendar, type PedidoAgendamento } from './ModalAgendar'
import { VisaoMes } from './VisaoMes'

type Visao = 'dia' | 'semana' | 'mes'
const VISOES: { valor: Visao; rotulo: string }[] = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'semana', rotulo: 'Semana' },
  { valor: 'mes', rotulo: 'Mês' },
]

function visaoPadrao(): Visao {
  return typeof window !== 'undefined' && window.innerWidth < 768 ? 'dia' : 'semana'
}

function tituloPeriodo(visao: Visao, data: string): string {
  const ano = data.slice(0, 4)
  if (visao === 'dia') return `${nomeDiaLongo(data)}, ${Number(data.slice(8))} de ${nomeMes(data)}`
  if (visao === 'mes') return `${nomeMes(data)} de ${ano}`
  const [ini, , , , , , fim] = diasDaSemana(data)
  const mesmoMes = ini.slice(0, 7) === fim.slice(0, 7)
  return mesmoMes
    ? `${Number(ini.slice(8))} – ${Number(fim.slice(8))} de ${nomeMes(fim)} de ${fim.slice(0, 4)}`
    : `${Number(ini.slice(8))} de ${nomeMes(ini)} – ${Number(fim.slice(8))} de ${nomeMes(fim)} de ${fim.slice(0, 4)}`
}

export function Agenda() {
  const { clinica } = useClinica()
  const [params, setParams] = useSearchParams()
  const visao = (params.get('visao') as Visao) || visaoPadrao()
  const data = params.get('data') || hoje()
  const pacienteFiltro = params.get('paciente') || ''
  const [mostrarRemarcadas, setMostrarRemarcadas] = useState(false)
  const [pedido, setPedido] = useState<PedidoAgendamento | null>(null)

  function mudar(novo: Record<string, string>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(novo)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p, { replace: true })
  }

  const [inicio, fim] = useMemo(() => {
    if (visao === 'dia') return [data, adicionarDias(data, 1)]
    if (visao === 'semana') {
      const seg = inicioDaSemana(data)
      return [seg, adicionarDias(seg, 7)]
    }
    const grade = gradeDoMes(data.slice(0, 7))
    return [grade[0][0], adicionarDias(grade[grade.length - 1][6], 1)]
  }, [visao, data])

  const { dados: sessoes, carregando, erro } = useSessoesPeriodo(clinica.id, inicio, fim)
  const { dados: pacientes } = useColecao<Paciente>(caminhoPacientes(clinica.id), 'nome')
  const ativos = pacientes.filter((p) => p.ativo)
  const { dados: planejamento } = useDocumento<Planejamento & { id: string }>(pacienteFiltro ? caminhoPlanejamento(clinica.id, pacienteFiltro) : null)
  const fases = pacienteFiltro ? (planejamento?.fases ?? []) : []

  const visiveis = sessoes.filter((s) => (!pacienteFiltro || s.pacienteId === pacienteFiltro) && (mostrarRemarcadas || s.status !== 'remarcada'))

  function navegar(direcao: -1 | 1) {
    if (visao === 'dia') mudar({ data: adicionarDias(data, direcao) })
    else if (visao === 'semana') mudar({ data: adicionarDias(data, 7 * direcao) })
    else mudar({ data: `${adicionarMeses(data.slice(0, 7), direcao)}-01` })
  }

  const abrirDia = (d: string) => mudar({ visao: 'dia', data: d })
  const novaSessao = (d: string, horario: string) => setPedido({ data: d, horario, pacienteId: pacienteFiltro || undefined })

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Agenda</h1>
        <Botao onClick={() => novaSessao(data, '08:00')}>
          <Plus className="size-4" aria-hidden /> Agendar
        </Botao>
      </div>

      {/* Barra de navegação */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Botao variante="secundario" onClick={() => mudar({ data: '' })} className="px-3 py-2">Hoje</Botao>
        <div className="flex">
          <button type="button" onClick={() => navegar(-1)} aria-label="Período anterior" className="rounded-l-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => navegar(1)} aria-label="Próximo período" className="-ml-px rounded-r-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <h2 className="min-w-0 flex-1 truncate font-semibold first-letter:uppercase sm:text-lg" aria-live="polite">{tituloPeriodo(visao, data)}</h2>
        <div className="flex rounded-lg border border-slate-300 bg-white p-0.5" role="group" aria-label="Visualização">
          {VISOES.map((v) => (
            <button
              key={v.valor}
              type="button"
              aria-pressed={visao === v.valor}
              onClick={() => mudar({ visao: v.valor })}
              className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', visao === v.valor ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100')}
            >
              {v.rotulo}
            </button>
          ))}
        </div>
      </div>

      {/* Filtros e legenda */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-slate-600">Paciente</span>
          <select
            value={pacienteFiltro}
            onChange={(e) => mudar({ paciente: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-brand focus:outline-none"
          >
            <option value="">Todos</option>
            {pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={mostrarRemarcadas} onChange={(e) => setMostrarRemarcadas(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          Mostrar remarcadas
        </label>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 sm:ml-auto" aria-label="Legenda">
          {(['agendada', 'realizada', 'falta_cobrada', 'falta_nao_cobrada'] as const).map((s) => {
            const Icone = ESTILO_STATUS[s].icone
            return (
              <li key={s} className="flex items-center gap-1">
                <span className={clsx('flex size-4 items-center justify-center rounded border', ESTILO_STATUS[s].bloco)}>
                  <Icone className="size-3" aria-hidden />
                </span>
                {ROTULO_STATUS[s]}
              </li>
            )
          })}
        </ul>
      </div>

      {pacienteFiltro && fases.length > 0 && (
        <p className="mb-3 text-sm text-slate-600">
          <span className="mr-1 inline-block size-2 rounded-full bg-violet-400 align-middle" aria-hidden /> As fases do planejamento deste paciente aparecem em roxo nos dias.
        </p>
      )}
      {erro && <div className="mb-3"><Alerta>Não foi possível carregar a agenda.</Alerta></div>}

      <div className={clsx('transition-opacity', carregando && 'opacity-60')}>
        {visao === 'mes' ? (
          <VisaoMes mes={data.slice(0, 7)} sessoes={visiveis} fases={fases} onAbrirDia={abrirDia} onNovaSessao={novaSessao} />
        ) : (
          <GradeHorarios dias={visao === 'dia' ? [data] : diasDaSemana(data)} sessoes={visiveis} fases={fases} onNovaSessao={novaSessao} onAbrirDia={abrirDia} />
        )}
      </div>
      {!carregando && visiveis.length === 0 && (
        <p className="mt-3 text-center text-sm text-slate-500">Nenhuma sessão neste período. Clique num horário para agendar.</p>
      )}

      <ModalAgendar pedido={pedido} onFechar={() => setPedido(null)} pacientes={ativos} />
    </>
  )
}
