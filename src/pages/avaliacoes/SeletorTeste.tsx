import { Check, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useBiblioteca } from '../../biblioteca/servicoBiblioteca'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Botao, Modal } from '../../components/form'
import type { CategoriaTeste, DefinicaoTeste } from '../../domain/avaliacao/tipos'
import { useT } from '../../i18n'
import { EditorTeste } from '../biblioteca/EditorTeste'
import { nomeCategoria, nomeRegiao, nomeTeste, normalizarBusca, resumoTipo } from './rotulos'

/** Escolha de testes da biblioteca para uma etapa da avaliação (uma categoria por vez). */
export function SeletorTeste({
  aberto,
  categoria,
  onFechar,
  jaAdicionados,
  onEscolher,
}: {
  aberto: boolean
  categoria: CategoriaTeste
  onFechar: () => void
  jaAdicionados: Set<string>
  onEscolher: (t: DefinicaoTeste) => void
}) {
  const { clinica } = useClinica()
  const av = useT().avaliacao
  const { testes } = useBiblioteca(clinica.id, { ativo: aberto })
  const [busca, setBusca] = useState('')
  const [criando, setCriando] = useState(false)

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
  }, [busca, categoria, testes])

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={`${av.adicionarTeste} · ${nomeCategoria(categoria)}`}>
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={av.buscarTeste}
            aria-label={av.buscarTeste}
            className="block w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
          />
        </div>

        {grupos.map(([titulo, lista]) => (
          <section key={titulo}>
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</h3>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {lista.map((x) => {
                const ja = jaAdicionados.has(x.id)
                return (
                  <li key={x.id}>
                    <button
                      type="button"
                      disabled={ja}
                      onClick={() => onEscolher(x)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50 disabled:cursor-default disabled:text-slate-400 disabled:hover:bg-transparent"
                    >
                      <span>
                        {nomeTeste(x)}
                        <span className="ml-2 text-xs text-slate-400">{resumoTipo(x)}</span>
                        {x.referencia && <span className="block text-xs text-slate-500">{av.refCurta} {x.referencia}</span>}
                      </span>
                      {ja ? <Check className="size-4" aria-label={av.jaAdicionado} /> : <Plus className="size-4 text-brand-texto" aria-hidden />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {grupos.length === 0 && <p className="text-sm text-slate-500">{av.nenhumEncontrado}</p>}

        {criando ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 text-sm font-medium">{av.criarPersonalizado}</div>
            <EditorTeste
              categoriaInicial={categoria}
              rotuloSalvar={av.criarAdicionar}
              onSalvo={(novo) => {
                setCriando(false)
                onEscolher(novo)
              }}
            />
          </div>
        ) : (
          <Botao variante="secundario" onClick={() => setCriando(true)}>
            <Plus className="size-4" aria-hidden /> {av.criarPersonalizado}
          </Botao>
        )}
      </div>
    </Modal>
  )
}
