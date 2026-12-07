import { CalendarDays, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSessoesPeriodo } from '../agenda/hooks'
import { ChipStatus } from '../agenda/status'
import { useClinica } from '../clinica/ClinicaProvider'
import { Alerta, Carregando } from '../components/form'
import { Cartao, TituloPagina } from '../components/ui'
import { adicionarDias, hora, nomeDiaLongo, somarMinutos } from '../domain/agenda/datas'
import type { SessaoAgenda } from '../domain/agenda/tipos'
import { useT } from '../i18n'
import { formatarData, hoje } from '../lib/datas'

function LinhaSessao({ s, mostrarData }: { s: SessaoAgenda; mostrarData?: boolean }) {
  return (
    <li>
      <Link to={`/agenda/sessoes/${s.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
        <span className="w-24 shrink-0 text-sm tabular-nums text-slate-600">
          {mostrarData ? formatarData(s.inicio.slice(0, 10)).slice(0, 5) + ' ' : ''}
          {hora(s.inicio)}
          {!mostrarData && `–${hora(somarMinutos(s.inicio, s.duracaoMin))}`}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">{s.pacienteNome}</span>
        <ChipStatus status={s.status} className="hidden sm:inline-flex" />
        <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
      </Link>
    </li>
  )
}

export function Inicio() {
  const { clinica } = useClinica()
  const t = useT()
  const p = t.paginas.inicio
  const dia = hoje()
  const { dados, carregando, erro } = useSessoesPeriodo(clinica.id, adicionarDias(dia, -7), adicionarDias(dia, 1))
  const deHoje = dados.filter((s) => s.inicio.startsWith(dia) && s.status !== 'remarcada')
  const pendentes = dados.filter((s) => !s.inicio.startsWith(dia) && (s.status === 'agendada' || (s.status === 'realizada' && !s.evolucaoTexto?.trim())))

  return (
    <>
      <TituloPagina titulo={p.titulo} descricao={`${nomeDiaLongo(dia)}, ${formatarData(dia)}`} />
      {erro && <div className="mb-4"><Alerta>{p.erroSessoes}</Alerta></div>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Cartao>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-semibold">{p.sessoesHoje} {!carregando && `(${deHoje.length})`}</h2>
            <Link to="/agenda?visao=dia" className="inline-flex items-center gap-1 text-sm font-medium text-brand-texto hover:underline">
              <CalendarDays className="size-4" aria-hidden /> {t.comum.nav.agenda}
            </Link>
          </div>
          {carregando ? (
            <Carregando />
          ) : deHoje.length ? (
            <ul className="-mx-2 divide-y divide-slate-100">{deHoje.map((s) => <LinhaSessao key={s.id} s={s} />)}</ul>
          ) : (
            <p className="py-4 text-sm text-slate-500">{p.nenhumaHoje}</p>
          )}
        </Cartao>

        <Cartao>
          <h2 className="font-semibold">{p.pendencias}</h2>
          <p className="mb-2 text-sm text-slate-500">{p.pendenciasDescricao}</p>
          {carregando ? null : pendentes.length ? (
            <ul className="-mx-2 divide-y divide-slate-100">{pendentes.map((s) => <LinhaSessao key={s.id} s={s} mostrarData />)}</ul>
          ) : (
            <p className="py-4 text-sm text-slate-500">{p.tudoEmDia}</p>
          )}
        </Cartao>
      </div>
    </>
  )
}
