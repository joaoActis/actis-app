import clsx from 'clsx'
import { ArrowLeft, ClipboardPlus, Pencil } from 'lucide-react'
import { createContext, useContext } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Carregando } from '../../components/form'
import { Cartao } from '../../components/ui'
import { idadeEm } from '../../domain/avaliacao/calculos'
import type { Avaliacao } from '../../domain/avaliacao/tipos'
import { useT, type Dicionario } from '../../i18n'
import { formatarData, hoje } from '../../lib/datas'
import { useColecao, useDocumento } from '../../lib/useFirestore'
import { caminhoAvaliacoes, caminhoPacientes } from '../../pacientes/servicoPacientes'
import type { Paciente } from '../../pacientes/tipos'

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

const ABAS: { para: string; chave: keyof Dicionario['pacientes']['abas'] }[] = [
  { para: '', chave: 'resumo' },
  { para: 'avaliacoes', chave: 'avaliacoes' },
  { para: 'planejamento', chave: 'planejamento' },
  { para: 'evolucoes', chave: 'evolucoes' },
  { para: 'dor', chave: 'dor' },
  { para: 'carga', chave: 'carga' },
  { para: 'financeiro', chave: 'financeiro' },
]

export function PerfilPaciente() {
  const { pacienteId = '' } = useParams()
  const { clinica } = useClinica()
  const t = useT()
  const p = t.pacientes
  const { dados: paciente, carregando } = useDocumento<Paciente>(`${caminhoPacientes(clinica.id)}/${pacienteId}`)
  const { dados: avaliacoes, carregando: carregandoAvaliacoes } = useColecao<Avaliacao>(caminhoAvaliacoes(clinica.id, pacienteId), 'data', 'desc')

  if (carregando) return <Carregando />
  if (!paciente) return <Alerta>{p.naoEncontrado}</Alerta>

  const detalhes = [paciente.nascimento && p.anos(idadeEm(paciente.nascimento, hoje())), paciente.sexo && (p.sexos[paciente.sexo] ?? paciente.sexo), paciente.ocupacao].filter(Boolean)

  return (
    <PacienteContext.Provider value={{ paciente, avaliacoes, carregandoAvaliacoes }}>
      <Link to="/pacientes" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> {t.comum.nav.pacientes}
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl font-semibold text-brand-strong" aria-hidden>
            {paciente.nome.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{paciente.nome}</h1>
            <p className="text-sm text-slate-500">
              {detalhes.join(' · ') || p.semDados}
              {!paciente.ativo && <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs text-slate-700">{p.arquivado}</span>}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to={`/pacientes/${paciente.id}/editar`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50">
            <Pencil className="size-4" aria-hidden /> {t.comum.acoes.editar}
          </Link>
          <Link to={`/pacientes/${paciente.id}/avaliacoes/nova`} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover">
            <ClipboardPlus className="size-4" aria-hidden /> {avaliacoes.length ? p.novaReavaliacao : p.novaAvaliacao}
          </Link>
        </div>
      </div>

      <nav className="-mx-4 mb-6 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-4 sm:mx-0 sm:px-0" aria-label={p.secoes}>
        <div className="flex min-w-max gap-1">
          {ABAS.map((aba) => (
            <NavLink
              key={aba.para}
              to={aba.para ? `/pacientes/${paciente.id}/${aba.para}` : `/pacientes/${paciente.id}`}
              end={!aba.para}
              className={({ isActive }) =>
                clsx(
                  '-mb-px border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap',
                  isActive ? 'border-brand text-brand-texto' : 'border-transparent text-slate-500 hover:text-slate-900',
                )
              }
            >
              {p.abas[aba.chave]}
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
  const p = useT().pacientes
  const ultima = avaliacoes[0]
  const dom = (v: string) => (v ? (p.dominancias[v] ?? v) : '')
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Cartao>
        <h2 className="mb-4 font-semibold">{p.dadosPaciente}</h2>
        <dl className="grid grid-cols-2 gap-4">
          <Info rotulo={p.nascimentoCurto} valor={formatarData(paciente.nascimento)} />
          <Info rotulo={p.telefone} valor={paciente.telefone} />
          <Info rotulo={p.email} valor={paciente.email} />
          <Info rotulo={p.ocupacao} valor={paciente.ocupacao} />
          <Info rotulo={p.domMMSS} valor={dom(paciente.domMMSS)} />
          <Info rotulo={p.domMMII} valor={dom(paciente.domMMII)} />
        </dl>
        {paciente.observacoes && <p className="mt-4 whitespace-pre-line border-t border-slate-100 pt-4 text-sm text-slate-700">{paciente.observacoes}</p>}
      </Cartao>
      <Cartao>
        <h2 className="mb-4 font-semibold">{p.ultimaAvaliacao}</h2>
        {ultima ? (
          <>
            <p className="text-sm text-slate-500">
              {formatarData(ultima.data)} · {ultima.tipo === 'inicial' ? p.avaliacaoInicial : p.reavaliacao} · {p.nTestes(ultima.testes.length)}
            </p>
            {ultima.anamnese.queixaPrincipal && (
              <div className="mt-3">
                <div className="text-xs text-slate-500">{p.queixaPrincipal}</div>
                <p className="mt-0.5 whitespace-pre-line text-sm">{ultima.anamnese.queixaPrincipal}</p>
              </div>
            )}
            <Link to={`/pacientes/${paciente.id}/avaliacoes`} className="mt-4 inline-block text-sm font-medium text-brand-texto hover:underline">
              {p.verAvaliacoes}
            </Link>
          </>
        ) : (
          <p className="text-sm text-slate-500">{p.nenhumaAvaliacao}</p>
        )}
      </Cartao>
    </div>
  )
}
