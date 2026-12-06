import clsx from 'clsx'
import { ArrowLeft, ClipboardPlus, Pencil } from 'lucide-react'
import { createContext, useContext } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Carregando } from '../../components/form'
import { Cartao, EmConstrucao } from '../../components/ui'
import { idadeEm } from '../../domain/avaliacao/calculos'
import type { Avaliacao } from '../../domain/avaliacao/tipos'
import { dataBR, hoje } from '../../lib/datas'
import { useColecao, useDocumento } from '../../lib/useFirestore'
import { caminhoAvaliacoes, caminhoPacientes } from '../../pacientes/servicoPacientes'
import { OPCOES_SEXO, type Paciente } from '../../pacientes/tipos'

interface ContextoPaciente {
  paciente: Paciente
  avaliacoes: Avaliacao[] // mais recente primeiro
  carregandoAvaliacoes: boolean
}
const PacienteContext = createContext<ContextoPaciente | null>(null)

export function usePaciente() {
  const ctx = useContext(PacienteContext)
  if (!ctx) throw new Error('usePaciente fora do perfil do paciente')
  return ctx
}

const ABAS = [
  { para: '', rotulo: 'Resumo' },
  { para: 'avaliacoes', rotulo: 'Avaliações' },
  { para: 'planejamento', rotulo: 'Planejamento' },
  { para: 'evolucoes', rotulo: 'Evoluções e prescrição' },
  { para: 'dor-carga', rotulo: 'Dor e carga' },
  { para: 'financeiro', rotulo: 'Financeiro' },
]

export function PerfilPaciente() {
  const { pacienteId = '' } = useParams()
  const { clinica } = useClinica()
  const { dados: paciente, carregando } = useDocumento<Paciente>(`${caminhoPacientes(clinica.id)}/${pacienteId}`)
  const { dados: avaliacoes, carregando: carregandoAvaliacoes } = useColecao<Avaliacao>(caminhoAvaliacoes(clinica.id, pacienteId), 'data', 'desc')

  if (carregando) return <Carregando />
  if (!paciente) return <Alerta>Paciente não encontrado.</Alerta>

  const detalhes = [
    paciente.nascimento && `${idadeEm(paciente.nascimento, hoje())} anos`,
    OPCOES_SEXO.find((o) => o.valor === paciente.sexo && o.valor)?.rotulo,
    paciente.ocupacao,
  ].filter(Boolean)

  return (
    <PacienteContext.Provider value={{ paciente, avaliacoes, carregandoAvaliacoes }}>
      <Link to="/pacientes" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Pacientes
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl font-semibold text-brand-strong" aria-hidden>
            {paciente.nome.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{paciente.nome}</h1>
            <p className="text-sm text-slate-500">
              {detalhes.join(' · ') || 'Sem dados adicionais'}
              {!paciente.ativo && <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs text-slate-700">Arquivado</span>}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to={`/pacientes/${paciente.id}/editar`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
            <Pencil className="size-4" aria-hidden /> Editar
          </Link>
          <Link to={`/pacientes/${paciente.id}/avaliacoes/nova`} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-strong">
            <ClipboardPlus className="size-4" aria-hidden /> {avaliacoes.length ? 'Nova reavaliação' : 'Nova avaliação'}
          </Link>
        </div>
      </div>

      <nav className="-mx-4 mb-6 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-4 sm:mx-0 sm:px-0" aria-label="Seções do paciente">
        <div className="flex min-w-max gap-1">
          {ABAS.map((aba) => (
            <NavLink
              key={aba.para}
              to={aba.para ? `/pacientes/${paciente.id}/${aba.para}` : `/pacientes/${paciente.id}`}
              end={!aba.para}
              className={({ isActive }) =>
                clsx(
                  '-mb-px border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap',
                  isActive ? 'border-brand text-brand' : 'border-transparent text-slate-500 hover:text-slate-900',
                )
              }
            >
              {aba.rotulo}
            </NavLink>
          ))}
        </div>
      </nav>

      <Outlet />
    </PacienteContext.Provider>
  )
}

function Info({ rotulo, valor }: { rotulo: string; valor: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{rotulo}</dt>
      <dd className="mt-0.5 text-sm">{valor || '—'}</dd>
    </div>
  )
}

export function AbaResumo() {
  const { paciente, avaliacoes } = usePaciente()
  const ultima = avaliacoes[0]
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Cartao>
        <h2 className="mb-4 font-semibold">Dados do paciente</h2>
        <dl className="grid grid-cols-2 gap-4">
          <Info rotulo="Nascimento" valor={dataBR(paciente.nascimento)} />
          <Info rotulo="Telefone" valor={paciente.telefone} />
          <Info rotulo="E-mail" valor={paciente.email} />
          <Info rotulo="Ocupação" valor={paciente.ocupacao} />
          <Info rotulo="Dominância MMSS" valor={paciente.domMMSS} />
          <Info rotulo="Dominância MMII" valor={paciente.domMMII} />
        </dl>
        {paciente.observacoes && <p className="mt-4 whitespace-pre-line border-t border-slate-100 pt-4 text-sm text-slate-700">{paciente.observacoes}</p>}
      </Cartao>
      <Cartao>
        <h2 className="mb-4 font-semibold">Última avaliação</h2>
        {ultima ? (
          <>
            <p className="text-sm text-slate-500">
              {dataBR(ultima.data)} · {ultima.tipo === 'inicial' ? 'Avaliação inicial' : 'Reavaliação'} · {ultima.testes.length} testes
            </p>
            {ultima.anamnese.queixaPrincipal && (
              <div className="mt-3">
                <div className="text-xs text-slate-500">Queixa principal</div>
                <p className="mt-0.5 whitespace-pre-line text-sm">{ultima.anamnese.queixaPrincipal}</p>
              </div>
            )}
            <Link to={`/pacientes/${paciente.id}/avaliacoes`} className="mt-4 inline-block text-sm font-medium text-brand hover:underline">
              Ver avaliações e gráficos
            </Link>
          </>
        ) : (
          <p className="text-sm text-slate-500">Nenhuma avaliação registrada.</p>
        )}
      </Cartao>
    </div>
  )
}

export function AbaPlanejamento() {
  return <EmConstrucao fase="Fase 3" itens={['Metas de curto, médio e longo prazo', 'Fases do tratamento por semana, exibidas sobre a agenda']} />
}
export function AbaEvolucoes() {
  return <EmConstrucao fase="Fase 3" itens={['Evolução de cada sessão em texto livre', 'Prescrição estruturada (exercício, séries, repetições, carga, PSE)', 'Tudo ligado à sessão da agenda']} />
}
export function AbaDorCarga() {
  return <EmConstrucao fase="Fase 3" itens={['Registro de dor por sessão', 'Carga da sessão (PSE × minutos) e carga semanal', 'Gráficos de acompanhamento']} />
}
export function AbaFinanceiroPaciente() {
  return <EmConstrucao fase="Fase 4" itens={['Pacotes contratados e sessões restantes', 'Pagamentos e valores em aberto']} />
}
