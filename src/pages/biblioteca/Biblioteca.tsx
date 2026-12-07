import clsx from 'clsx'
import { ChevronRight, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useBiblioteca } from '../../biblioteca/servicoBiblioteca'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Carregando, Modal } from '../../components/form'
import { TituloPagina } from '../../components/ui'
import type { CategoriaTeste, DefinicaoTeste } from '../../domain/avaliacao/tipos'
import { useT } from '../../i18n'
import { CATEGORIAS, nomeCategoria, nomeRegiao, nomeTeste, normalizarBusca, resumoTipo } from '../avaliacoes/rotulos'
import { EditorTeste } from './EditorTeste'

/** Página "Biblioteca de testes": testes padrão + personalizados, por categoria. */
export function Biblioteca() {
  const { clinica } = useClinica()
  const t = useT()
  const av = t.avaliacao
  const [mostrarArquivados, setMostrarArquivados] = useState(false)
  const { testes, carregando, erro } = useBiblioteca(clinica.id, { incluirArquivados: mostrarArquivados })
  const [categoria, setCategoria] = useState<CategoriaTeste>('ortopedico')
  const [busca, setBusca] = useState('')
  // undefined = fechado; null = novo teste; teste = edição
  const [editando, setEditando] = useState<DefinicaoTeste | null | undefined>(undefined)

  const contagem = useMemo(() => Object.fromEntries(CATEGORIAS.map((c) => [c, testes.filter((x) => x.categoria === c && !x.arquivado).length])), [testes])

  const grupos = useMemo(() => {
    const termo = normalizarBusca(busca.trim())
    const mapa = new Map<string, DefinicaoTeste[]>()
    for (const x of testes) {
      if (x.categoria !== categoria) continue
      if (termo && !normalizarBusca(nomeTeste(x)).includes(termo) && !normalizarBusca(x.nome).includes(termo)) continue
      const chave = nomeRegiao(x.regiao)
      mapa.set(chave, [...(mapa.get(chave) ?? []), x])
    }
    return [...mapa.entries()]
  }, [testes, categoria, busca])

  return (
    <div>
      <TituloPagina
        titulo={av.biblioteca}
        descricao={av.bibliotecaSub}
        acoes={
          <Botao onClick={() => setEditando(null)}>
            <Plus className="size-4" aria-hidden /> {av.novoTeste}
          </Botao>
        }
      />

      <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex min-w-max gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
          {CATEGORIAS.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={categoria === c}
              onClick={() => setCategoria(c)}
              className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', categoria === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
            >
              {nomeCategoria(c)} <span className="text-xs text-slate-500">({contagem[c] ?? 0})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={av.buscarTeste}
            aria-label={av.buscarTeste}
            className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={mostrarArquivados} onChange={(e) => setMostrarArquivados(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          {av.mostrarArquivados}
        </label>
      </div>

      {erro && <Alerta>{t.comum.erroGenerico}</Alerta>}
      {carregando ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          {grupos.map(([regiao, lista]) => (
            <section key={regiao}>
              <h2 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{regiao}</h2>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                {lista.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => setEditando(x)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                      <span className="min-w-0 flex-1">
                        <span className={clsx('font-medium', x.arquivado && 'text-slate-400 line-through')}>{nomeTeste(x)}</span>
                        <span className="ml-2 text-xs text-slate-400">{resumoTipo(x)}</span>
                        {(x.referencia || x.faixaRisco) && (
                          <span className="mt-0.5 block text-xs text-slate-600">
                            {x.referencia && <span>{av.refCurta} {x.referencia}</span>}
                            {x.referencia && x.faixaRisco && <span className="mx-1.5 text-slate-300">·</span>}
                            {x.faixaRisco && <span>{av.faixaRisco}: {x.faixaRisco}</span>}
                          </span>
                        )}
                      </span>
                      <span className={clsx('shrink-0 rounded-full px-2 py-0.5 text-xs', x.personalizado ? 'bg-brand-soft text-brand-strong' : 'bg-slate-100 text-slate-600')}>
                        {x.arquivado ? av.arquivado : x.personalizado ? av.personalizado : av.padrao}
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {grupos.length === 0 && <p className="text-sm text-slate-500">{av.nenhumEncontrado}</p>}
        </div>
      )}

      <Modal aberto={editando !== undefined} onFechar={() => setEditando(undefined)} titulo={editando ? av.editarTeste : av.novoTeste}>
        {editando !== undefined && (
          <EditorTeste key={editando?.id ?? 'novo'} teste={editando ?? undefined} categoriaInicial={categoria} onSalvo={() => setEditando(undefined)} />
        )}
      </Modal>
    </div>
  )
}
