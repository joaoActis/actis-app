import clsx from 'clsx'
import { Check, Plus, Search } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, Modal, Selecao } from '../../components/form'
import { BIBLIOTECA_PADRAO } from '../../domain/avaliacao/biblioteca'
import type { CategoriaTeste, DefinicaoTeste, TipoResultado } from '../../domain/avaliacao/tipos'
import { localeAtual, useT } from '../../i18n'
import { useColecao } from '../../lib/useFirestore'
import { caminhoTestes, criarTestePersonalizado } from '../../pacientes/servicoPacientes'
import { CATEGORIAS, nomeCategoria, nomeRegiao, nomeTeste, nomeUnidade } from './rotulos'

const TIPOS: TipoResultado[] = ['bilateral', 'qualitativo', 'unico']

function normalizar(texto: string) {
  return texto.toLocaleLowerCase(localeAtual()).normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function NovoTeste({ onCriado }: { onCriado: (t: DefinicaoTeste) => void }) {
  const { clinica } = useClinica()
  const av = useT().avaliacao
  const [nome, setNome] = useState('')
  const [categoria, setCategoria] = useState<CategoriaTeste>('funcional')
  const [tipo, setTipo] = useState<TipoResultado>('bilateral')
  const [unidade, setUnidade] = useState('')
  const [melhor, setMelhor] = useState<'maior' | 'menor'>('maior')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function criar(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation()
    if (nome.trim().length < 2) return setErro(av.informeNomeTeste)
    if (tipo !== 'qualitativo' && !unidade.trim()) return setErro(av.informeUnidade)
    setSalvando(true)
    setErro(null)
    try {
      const novo = await criarTestePersonalizado(clinica.id, {
        nome,
        categoria,
        regiao: 'Personalizados',
        tipo,
        ...(tipo !== 'qualitativo' ? { unidade: unidade.trim(), melhor } : {}),
      })
      onCriado(novo)
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={criar} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4" noValidate>
      <div className="text-sm font-medium">{av.criarPersonalizado}</div>
      <Campo rotulo={av.nomeTeste} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Selecao rotulo={av.categoria} value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaTeste)} opcoes={CATEGORIAS.map((c) => ({ valor: c, rotulo: nomeCategoria(c) }))} />
        <Selecao rotulo={av.tipoResultado} value={tipo} onChange={(e) => setTipo(e.target.value as TipoResultado)} opcoes={TIPOS.map((x) => ({ valor: x, rotulo: av.tipos[x] }))} />
        {tipo !== 'qualitativo' && (
          <>
            <Campo rotulo={av.unidade} value={unidade} onChange={(e) => setUnidade(e.target.value)} placeholder="°, cm, s, reps, kg…" maxLength={12} />
            <Selecao rotulo={av.melhorResultado} value={melhor} onChange={(e) => setMelhor(e.target.value as 'maior' | 'menor')} opcoes={[{ valor: 'maior', rotulo: av.maiorMelhor }, { valor: 'menor', rotulo: av.menorMelhor }]} />
          </>
        )}
      </div>
      {erro && <Alerta>{erro}</Alerta>}
      <Botao type="submit" carregando={salvando}>{av.criarAdicionar}</Botao>
    </form>
  )
}

export function SeletorTeste({
  aberto,
  onFechar,
  jaAdicionados,
  onEscolher,
}: {
  aberto: boolean
  onFechar: () => void
  jaAdicionados: Set<string>
  onEscolher: (t: DefinicaoTeste) => void
}) {
  const { clinica } = useClinica()
  const av = useT().avaliacao
  const { dados: personalizados } = useColecao<DefinicaoTeste>(aberto ? caminhoTestes(clinica.id) : null, 'nome')
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState<CategoriaTeste | 'todas'>('todas')
  const [criando, setCriando] = useState(false)

  const grupos = useMemo(() => {
    const termo = normalizar(busca.trim())
    const todos = [...BIBLIOTECA_PADRAO, ...personalizados.map((x) => ({ ...x, personalizado: true, regiao: 'Personalizados' }))]
    const filtrados = todos.filter(
      (x) => (categoria === 'todas' || x.categoria === categoria) && (!termo || normalizar(nomeTeste(x)).includes(termo) || normalizar(x.nome).includes(termo)),
    )
    const mapa = new Map<string, DefinicaoTeste[]>()
    for (const x of filtrados) {
      const chave = `${nomeCategoria(x.categoria)} · ${nomeRegiao(x.regiao)}`
      mapa.set(chave, [...(mapa.get(chave) ?? []), x])
    }
    return [...mapa.entries()]
  }, [busca, categoria, personalizados])

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={av.adicionarTeste}>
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
        <div className="flex flex-wrap gap-1.5">
          {(['todas', ...CATEGORIAS] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoria(c)}
              className={clsx('rounded-full border px-3 py-1 text-xs font-medium', categoria === c ? 'border-brand bg-brand text-on-brand' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}
            >
              {c === 'todas' ? av.todas : nomeCategoria(c)}
            </button>
          ))}
        </div>

        {grupos.map(([titulo, testes]) => (
          <section key={titulo}>
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</h3>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {testes.map((x) => {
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
                        <span className="ml-2 text-xs text-slate-400">
                          {x.tipo === 'qualitativo' ? `${av.lados} · ${av.qualitativo}` : `${x.tipo === 'bilateral' ? `${av.lados} · ` : ''}${nomeUnidade(x.unidade)}`}
                        </span>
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
          <NovoTeste
            onCriado={(novo) => {
              setCriando(false)
              onEscolher(novo)
            }}
          />
        ) : (
          <Botao variante="secundario" onClick={() => setCriando(true)}>
            <Plus className="size-4" aria-hidden /> {av.criarPersonalizado}
          </Botao>
        )}
      </div>
    </Modal>
  )
}
