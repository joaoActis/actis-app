import clsx from 'clsx'
import { Check, Plus, Search } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, Modal, Selecao } from '../../components/form'
import { BIBLIOTECA_PADRAO } from '../../domain/avaliacao/biblioteca'
import { ROTULO_CATEGORIA, type CategoriaTeste, type DefinicaoTeste, type TipoResultado } from '../../domain/avaliacao/tipos'
import { useColecao } from '../../lib/useFirestore'
import { caminhoTestes, criarTestePersonalizado } from '../../pacientes/servicoPacientes'

const CATEGORIAS = Object.keys(ROTULO_CATEGORIA) as CategoriaTeste[]
const ROTULO_TIPO: Record<TipoResultado, string> = {
  bilateral: 'Número para cada lado (D e E)',
  qualitativo: 'Positivo/Negativo para cada lado',
  unico: 'Um único número',
}

function normalizar(t: string) {
  return t.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function NovoTeste({ onCriado }: { onCriado: (t: DefinicaoTeste) => void }) {
  const { clinica } = useClinica()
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
    if (nome.trim().length < 2) return setErro('Informe o nome do teste.')
    if (tipo !== 'qualitativo' && !unidade.trim()) return setErro('Informe a unidade (ex.: °, cm, s, reps).')
    setSalvando(true)
    setErro(null)
    try {
      const t = await criarTestePersonalizado(clinica.id, {
        nome,
        categoria,
        regiao: 'Personalizados',
        tipo,
        ...(tipo !== 'qualitativo' ? { unidade: unidade.trim(), melhor } : {}),
      })
      onCriado(t)
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={criar} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4" noValidate>
      <div className="text-sm font-medium">Criar teste personalizado</div>
      <Campo rotulo="Nome do teste" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Selecao rotulo="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaTeste)} opcoes={CATEGORIAS.map((c) => ({ valor: c, rotulo: ROTULO_CATEGORIA[c] }))} />
        <Selecao rotulo="Tipo de resultado" value={tipo} onChange={(e) => setTipo(e.target.value as TipoResultado)} opcoes={(Object.keys(ROTULO_TIPO) as TipoResultado[]).map((t) => ({ valor: t, rotulo: ROTULO_TIPO[t] }))} />
        {tipo !== 'qualitativo' && (
          <>
            <Campo rotulo="Unidade" value={unidade} onChange={(e) => setUnidade(e.target.value)} placeholder="°, cm, s, reps, kg…" maxLength={12} />
            <Selecao rotulo="Melhor resultado" value={melhor} onChange={(e) => setMelhor(e.target.value as 'maior' | 'menor')} opcoes={[{ valor: 'maior', rotulo: 'Quanto maior, melhor' }, { valor: 'menor', rotulo: 'Quanto menor, melhor (tempo)' }]} />
          </>
        )}
      </div>
      {erro && <Alerta>{erro}</Alerta>}
      <Botao type="submit" carregando={salvando}>Criar e adicionar</Botao>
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
  const { dados: personalizados } = useColecao<DefinicaoTeste>(aberto ? caminhoTestes(clinica.id) : null, 'nome')
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState<CategoriaTeste | 'todas'>('todas')
  const [criando, setCriando] = useState(false)

  const grupos = useMemo(() => {
    const termo = normalizar(busca.trim())
    const todos = [...BIBLIOTECA_PADRAO, ...personalizados.map((t) => ({ ...t, personalizado: true, regiao: 'Personalizados' }))]
    const filtrados = todos.filter((t) => (categoria === 'todas' || t.categoria === categoria) && (!termo || normalizar(t.nome).includes(termo)))
    const mapa = new Map<string, DefinicaoTeste[]>()
    for (const t of filtrados) {
      const chave = `${ROTULO_CATEGORIA[t.categoria]} · ${t.regiao}`
      mapa.set(chave, [...(mapa.get(chave) ?? []), t])
    }
    return [...mapa.entries()]
  }, [busca, categoria, personalizados])

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Adicionar teste">
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar teste"
            aria-label="Buscar teste"
            className="block w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['todas', ...CATEGORIAS] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoria(c)}
              className={clsx('rounded-full border px-3 py-1 text-xs font-medium', categoria === c ? 'border-brand bg-brand text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}
            >
              {c === 'todas' ? 'Todas' : ROTULO_CATEGORIA[c]}
            </button>
          ))}
        </div>

        {grupos.map(([titulo, testes]) => (
          <section key={titulo}>
            <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</h3>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {testes.map((t) => {
                const ja = jaAdicionados.has(t.id)
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      disabled={ja}
                      onClick={() => onEscolher(t)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50 disabled:cursor-default disabled:text-slate-400 disabled:hover:bg-transparent"
                    >
                      <span>
                        {t.nome}
                        <span className="ml-2 text-xs text-slate-400">
                          {t.tipo === 'qualitativo' ? 'D/E · qualitativo' : `${t.tipo === 'bilateral' ? 'D/E · ' : ''}${t.unidade}`}
                        </span>
                      </span>
                      {ja ? <Check className="size-4" aria-label="Já adicionado" /> : <Plus className="size-4 text-brand" aria-hidden />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {grupos.length === 0 && <p className="text-sm text-slate-500">Nenhum teste encontrado.</p>}

        {criando ? (
          <NovoTeste
            onCriado={(t) => {
              setCriando(false)
              onEscolher(t)
            }}
          />
        ) : (
          <Botao variante="secundario" onClick={() => setCriando(true)}>
            <Plus className="size-4" aria-hidden /> Criar teste personalizado
          </Botao>
        )}
      </div>
    </Modal>
  )
}
