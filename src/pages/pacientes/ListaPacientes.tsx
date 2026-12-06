import { ChevronRight, Plus, Search, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Carregando } from '../../components/form'
import { Cartao, TituloPagina } from '../../components/ui'
import { idadeEm } from '../../domain/avaliacao/calculos'
import { hoje } from '../../lib/datas'
import { useColecao } from '../../lib/useFirestore'
import { caminhoPacientes } from '../../pacientes/servicoPacientes'
import type { Paciente } from '../../pacientes/tipos'

function normalizar(t: string) {
  return t.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function ListaPacientes() {
  const { clinica } = useClinica()
  const { dados: pacientes, carregando, erro } = useColecao<Paciente>(caminhoPacientes(clinica.id), 'nome')
  const [busca, setBusca] = useState('')
  const [verArquivados, setVerArquivados] = useState(false)

  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim())
    return pacientes.filter((p) => p.ativo !== verArquivados && (!termo || normalizar(p.nome).includes(termo)))
  }, [pacientes, busca, verArquivados])
  const arquivados = pacientes.filter((p) => !p.ativo).length

  return (
    <>
      <TituloPagina
        titulo="Pacientes"
        descricao={carregando ? undefined : `${pacientes.length - arquivados} ativos`}
        acoes={
          <Link to="/pacientes/novo" className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-strong">
            <Plus className="size-4" aria-hidden />
            Novo paciente
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar pelo nome"
            aria-label="Buscar paciente pelo nome"
            className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
          />
        </div>
        {arquivados > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={verArquivados} onChange={(e) => setVerArquivados(e.target.checked)} className="size-4 accent-brand" />
            Ver arquivados ({arquivados})
          </label>
        )}
      </div>

      {erro && <Alerta>Não foi possível carregar os pacientes.</Alerta>}
      {carregando ? (
        <Carregando />
      ) : filtrados.length === 0 ? (
        <Cartao className="py-10 text-center">
          <UserRound className="mx-auto size-8 text-slate-300" aria-hidden />
          <p className="mt-3 text-sm text-slate-600">
            {pacientes.length === 0 ? 'Nenhum paciente cadastrado ainda.' : 'Nenhum paciente encontrado.'}
          </p>
          {pacientes.length === 0 && (
            <Link to="/pacientes/novo" className="mt-4 inline-block text-sm font-medium text-brand hover:underline">Cadastrar o primeiro paciente</Link>
          )}
        </Cartao>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filtrados.map((p) => (
            <li key={p.id}>
              <Link to={`/pacientes/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong" aria-hidden>
                  {p.nome.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.nome}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {[p.nascimento && `${idadeEm(p.nascimento, hoje())} anos`, p.telefone, p.ocupacao].filter(Boolean).join(' · ') || 'Sem dados adicionais'}
                  </span>
                </span>
                <ChevronRight className="size-4 text-slate-400" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
