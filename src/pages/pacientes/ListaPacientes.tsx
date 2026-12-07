import { ChevronRight, Plus, Search, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Carregando } from '../../components/form'
import { Cartao, TituloPagina } from '../../components/ui'
import { idadeEm } from '../../domain/avaliacao/calculos'
import { localeAtual, useT } from '../../i18n'
import { hoje } from '../../lib/datas'
import { useColecao } from '../../lib/useFirestore'
import { caminhoPacientes } from '../../pacientes/servicoPacientes'
import type { Paciente } from '../../pacientes/tipos'

function normalizar(texto: string) {
  return texto.toLocaleLowerCase(localeAtual()).normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export function ListaPacientes() {
  const { clinica } = useClinica()
  const t = useT()
  const p = t.pacientes
  const { dados: pacientes, carregando, erro } = useColecao<Paciente>(caminhoPacientes(clinica.id), 'nome')
  const [busca, setBusca] = useState('')
  const [verArquivados, setVerArquivados] = useState(false)

  const filtrados = useMemo(() => {
    const termo = normalizar(busca.trim())
    return pacientes.filter((x) => x.ativo !== verArquivados && (!termo || normalizar(x.nome).includes(termo)))
  }, [pacientes, busca, verArquivados])
  const arquivados = pacientes.filter((x) => !x.ativo).length

  return (
    <>
      <TituloPagina
        titulo={t.comum.nav.pacientes}
        descricao={carregando ? undefined : p.ativos(pacientes.length - arquivados)}
        acoes={
          <Link to="/pacientes/novo" className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-on-brand hover:bg-brand-hover">
            <Plus className="size-4" aria-hidden />
            {p.novoPaciente}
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
            placeholder={p.buscarNome}
            aria-label={p.buscarPaciente}
            className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
          />
        </div>
        {arquivados > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={verArquivados} onChange={(e) => setVerArquivados(e.target.checked)} className="size-4 accent-brand" />
            {p.verArquivados(arquivados)}
          </label>
        )}
      </div>

      {erro && <Alerta>{p.erroCarregar}</Alerta>}
      {carregando ? (
        <Carregando />
      ) : filtrados.length === 0 ? (
        <Cartao className="py-10 text-center">
          <UserRound className="mx-auto size-8 text-slate-300" aria-hidden />
          <p className="mt-3 text-sm text-slate-600">{pacientes.length === 0 ? p.nenhumCadastrado : p.nenhumEncontrado}</p>
          {pacientes.length === 0 && (
            <Link to="/pacientes/novo" className="mt-4 inline-block text-sm font-medium text-brand-texto hover:underline">{p.cadastrarPrimeiro}</Link>
          )}
        </Cartao>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filtrados.map((x) => (
            <li key={x.id}>
              <Link to={`/pacientes/${x.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong" aria-hidden>
                  {x.nome.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{x.nome}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {[x.nascimento && p.anos(idadeEm(x.nascimento, hoje())), x.telefone, x.ocupacao].filter(Boolean).join(' · ') || p.semDados}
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
