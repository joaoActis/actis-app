import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import clsx from 'clsx'
import { GripVertical, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useUsuario } from '../../auth/AuthProvider'
import { atualizarSessao, caminhoModelosPrescricao, excluirModeloPrescricao, salvarModeloPrescricao, type AlteracaoSessao } from '../../agenda/servicoAgenda'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Modal, Selecao } from '../../components/form'
import { hora } from '../../domain/agenda/datas'
import {
  blocoVazio,
  contarExercicios,
  copiarBlocos,
  exercicioVazio,
  LIMITE_BLOCOS,
  LIMITE_EXERCICIOS_BLOCO,
  limparPrescricao,
  mover,
  prescricaoDaSessao,
  TIPOS_SESSAO,
  type BlocoPrescricao,
  type ExercicioBloco,
  type ModeloPrescricao,
  type Prescricao,
  type TipoSessao,
} from '../../domain/agenda/prescricao'
import type { SessaoAgenda } from '../../domain/agenda/tipos'
import { useT } from '../../i18n'
import { separadorDecimal } from '../../i18n/idioma'
import { formatarData } from '../../lib/datas'
import { useColecao } from '../../lib/useFirestore'

const estiloCompacto =
  'block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-base sm:text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

interface Registro {
  data: string
  tipo: TipoSessao
  objetivo: string
  observacoes: string
  prescricao: Prescricao
}

function registroDe(s: SessaoAgenda, nomeBlocoAntigo: string): Registro {
  return {
    data: s.inicio.slice(0, 10),
    tipo: s.tipoSessao ?? 'atendimento',
    objetivo: s.objetivo ?? '',
    observacoes: s.observacoes ?? '',
    prescricao: prescricaoDaSessao(s, nomeBlocoAntigo),
  }
}

/** Janela de registro da prescrição da sessão. Salva direto na sessão. */
export function ModalPrescricao({
  aberto,
  onFechar,
  sessao,
  anterior,
  onSalvo,
}: {
  aberto: boolean
  onFechar: () => void
  sessao: SessaoAgenda
  /** Última sessão do paciente com prescrição (para copiar). */
  anterior?: SessaoAgenda
  onSalvo: (alteracao: AlteracaoSessao) => void
}) {
  const a = useT().agenda
  const sujo = useRef(false)

  function pedirFechar() {
    if (sujo.current && !window.confirm(a.descartarAlteracoes)) return
    sujo.current = false
    onFechar()
  }

  return (
    <Modal aberto={aberto} onFechar={pedirFechar} titulo={a.registroSessao} largura="max-w-4xl">
      {aberto && (
        <Conteudo
          sessao={sessao}
          anterior={anterior}
          onSujo={(v) => {
            sujo.current = v
          }}
          onCancelar={pedirFechar}
          onSalvo={(alt) => {
            sujo.current = false
            onSalvo(alt)
            onFechar()
          }}
        />
      )}
    </Modal>
  )
}

function Conteudo({
  sessao,
  anterior,
  onSujo,
  onCancelar,
  onSalvo,
}: {
  sessao: SessaoAgenda
  anterior?: SessaoAgenda
  onSujo: (sujo: boolean) => void
  onCancelar: () => void
  onSalvo: (alteracao: AlteracaoSessao) => void
}) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const t = useT()
  const a = t.agenda
  const [inicial] = useState(() => registroDe(sessao, a.prescricao))
  const [r, setR] = useState(inicial)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [nomeModelo, setNomeModelo] = useState<string | null>(null)
  const [focarId, setFocarId] = useState<string | null>(null)
  const { dados: modelos } = useColecao<ModeloPrescricao>(caminhoModelosPrescricao(clinica.id), 'nome')
  const idListaBlocos = useId()

  useEffect(() => {
    onSujo(JSON.stringify(r) !== JSON.stringify(inicial))
  }, [r, inicial, onSujo])

  const p = r.prescricao
  const setP = (parcial: Partial<Prescricao>) => {
    setAviso(null)
    setR((atual) => ({ ...atual, prescricao: { ...atual.prescricao, ...parcial } }))
  }
  const setBlocos = (f: (b: BlocoPrescricao[]) => BlocoPrescricao[]) => setR((atual) => ({ ...atual, prescricao: { ...atual.prescricao, blocos: f(atual.prescricao.blocos) } }))
  const alterarBloco = (id: string, f: (b: BlocoPrescricao) => BlocoPrescricao) => setBlocos((bs) => bs.map((b) => (b.id === id ? f(b) : b)))

  function adicionarBloco() {
    const novo = blocoVazio()
    setBlocos((bs) => [...bs, novo])
    setFocarId(`bloco-${novo.id}`)
  }

  function adicionarExercicio(blocoId: string, depoisDe?: string) {
    const novo = exercicioVazio()
    alterarBloco(blocoId, (b) => {
      if (b.exercicios.length >= LIMITE_EXERCICIOS_BLOCO) return b
      const i = depoisDe ? b.exercicios.findIndex((e) => e.id === depoisDe) + 1 : b.exercicios.length
      const lista = [...b.exercicios]
      lista.splice(i, 0, novo)
      return { ...b, exercicios: lista }
    })
    setFocarId(`ex-${novo.id}`)
  }

  function aplicar(origem: Prescricao) {
    const atual = limparPrescricao(p)
    if ((contarExercicios(atual.blocos) > 0 || atual.texto) && !window.confirm(a.substituirPrescricao)) return
    setP({ modo: origem.modo, blocos: copiarBlocos(origem.blocos), texto: origem.texto })
  }

  async function salvarModelo() {
    const nome = nomeModelo?.trim()
    if (!nome) return
    const limpa = limparPrescricao(p)
    if (contarExercicios(limpa.blocos) === 0 && !limpa.texto) return setAviso(a.modeloVazio)
    try {
      await salvarModeloPrescricao(clinica.id, usuario.uid, nome, limpa)
      setNomeModelo(null)
      setAviso(a.modeloSalvo(nome))
    } catch {
      setErro(t.comum.erroSalvar)
    }
  }

  async function salvar() {
    if (!r.data) return
    setSalvando(true)
    setErro(null)
    const limpa = limparPrescricao(p)
    const alteracao: AlteracaoSessao = {
      tipoSessao: r.tipo,
      objetivo: r.objetivo.trim(),
      observacoes: r.observacoes.trim(),
      prescricaoModo: limpa.modo,
      prescricaoBlocos: limpa.blocos,
      prescricaoTexto: limpa.texto,
      prescricao: [], // o formato antigo passa para os blocos
    }
    if (r.data !== inicial.data) alteracao.inicio = `${r.data}T${hora(sessao.inicio)}`
    try {
      await atualizarSessao(clinica.id, sessao.id, alteracao)
      onSalvo(alteracao)
    } catch {
      setErro(a.erroPrescricao)
      setSalvando(false)
    }
  }

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function soltarBloco(ev: DragEndEvent) {
    const { active, over } = ev
    if (!over || active.id === over.id) return
    setBlocos((bs) => mover(bs, bs.findIndex((b) => b.id === active.id), bs.findIndex((b) => b.id === over.id)))
  }

  const opcoesModelo = useMemo(() => {
    const lista: { valor: string; rotulo: string }[] = [{ valor: '', rotulo: a.escolherModelo }]
    if (anterior) lista.push({ valor: '__anterior', rotulo: a.sessaoAnterior(formatarData(anterior.inicio.slice(0, 10))) })
    for (const m of modelos) lista.push({ valor: m.id, rotulo: m.nome })
    return lista
  }, [modelos, anterior, a])

  return (
    <div className="space-y-5">
      {/* 1. Cabeçalho da sessão */}
      <div className="grid gap-3 sm:grid-cols-[11rem_12rem_1fr]">
        <Campo rotulo={a.dataSessao} type="date" value={r.data} onChange={(e) => setR({ ...r, data: e.target.value })} required />
        <Selecao
          rotulo={a.tipo}
          value={r.tipo}
          onChange={(e) => setR({ ...r, tipo: e.target.value as TipoSessao })}
          opcoes={TIPOS_SESSAO.map((x) => ({ valor: x, rotulo: a.tiposSessao[x] }))}
        />
        <Campo rotulo={a.objetivoDia} value={r.objetivo} onChange={(e) => setR({ ...r, objetivo: e.target.value })} placeholder={a.exObjetivo} maxLength={200} />
      </div>
      {r.data !== inicial.data && <p className="-mt-3 text-xs text-amber-700">{a.dataMuda}</p>}
      <AreaTexto rotulo={a.observacoes} rows={2} value={r.observacoes} onChange={(e) => setR({ ...r, observacoes: e.target.value })} placeholder={a.observacoesPh} maxLength={20000} />

      {/* 2. Barra de controles e modelos */}
      <div className="flex flex-wrap items-end gap-3 border-y border-slate-200 py-3">
        <div role="radiogroup" aria-label={a.modoPrescricao} className="inline-flex rounded-lg bg-slate-100 p-1">
          {(['blocos', 'texto'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={p.modo === m}
              onClick={() => setP({ modo: m })}
              className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', p.modo === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
            >
              {m === 'blocos' ? a.modoBlocos : a.modoTexto}
            </button>
          ))}
        </div>
        <Selecao
          rotulo={a.aplicarModelo}
          className="w-56"
          value=""
          onChange={(e) => {
            const v = e.target.value
            if (v === '__anterior' && anterior) aplicar(prescricaoDaSessao(anterior, a.prescricao))
            const m = modelos.find((x) => x.id === v)
            if (m) aplicar(m)
          }}
          opcoes={opcoesModelo}
        />
        {nomeModelo === null ? (
          <Botao variante="secundario" onClick={() => setNomeModelo('')}>
            <Save className="size-4" aria-hidden /> {a.salvarComoModelo}
          </Botao>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <Campo
              rotulo={a.nomeModelo}
              value={nomeModelo}
              onChange={(e) => setNomeModelo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  salvarModelo()
                }
              }}
              placeholder={a.exNomeModelo}
              maxLength={80}
              autoFocus
              className="w-56"
            />
            <Botao onClick={salvarModelo} disabled={!nomeModelo.trim()}>{t.comum.acoes.salvar}</Botao>
            <Botao variante="texto" onClick={() => setNomeModelo(null)}>{t.comum.acoes.cancelar}</Botao>
          </div>
        )}
      </div>
      {aviso && <Alerta tipo="info">{aviso}</Alerta>}
      {modelos.length > 0 && nomeModelo !== null && (
        <ListaModelos modelos={modelos} onExcluir={(m) => window.confirm(a.excluirModelo(m.nome)) && excluirModeloPrescricao(clinica.id, m.id)} />
      )}

      {/* 3. Blocos e exercícios, ou texto corrido */}
      {p.modo === 'texto' ? (
        <div>
          <AreaTexto rotulo={a.modoTexto} rows={12} value={p.texto} onChange={(e) => setP({ texto: e.target.value })} placeholder={a.textoCorridoPh} maxLength={20000} />
          {contarExercicios(p.blocos) > 0 && <p className="mt-1.5 text-xs text-slate-500">{a.textoCorridoAviso}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <datalist id={idListaBlocos}>
            {a.sugestoesBloco.map((s) => <option key={s} value={s} />)}
          </datalist>
          {p.blocos.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{a.semBlocos}</p>}
          <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={soltarBloco}>
            <SortableContext items={p.blocos.map((b) => b.id)} strategy={verticalListSortingStrategy}>
              {p.blocos.map((b, i) => (
                <CartaoBloco
                  key={b.id}
                  bloco={b}
                  indice={i}
                  listaSugestoes={idListaBlocos}
                  focarId={focarId}
                  onAlterar={(f) => alterarBloco(b.id, f)}
                  onRemover={() => setBlocos((bs) => bs.filter((x) => x.id !== b.id))}
                  onAdicionarExercicio={(depoisDe) => adicionarExercicio(b.id, depoisDe)}
                />
              ))}
            </SortableContext>
          </DndContext>
          {p.blocos.length < LIMITE_BLOCOS && (
            <Botao variante="secundario" onClick={adicionarBloco}>
              <Plus className="size-4" aria-hidden /> {a.maisBloco}
            </Botao>
          )}
        </div>
      )}

      <div className="sticky bottom-0 -mx-5 -mb-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3">
        {erro && <div className="w-full"><Alerta>{erro}</Alerta></div>}
        <Botao variante="secundario" onClick={onCancelar}>{t.comum.acoes.cancelar}</Botao>
        <Botao onClick={salvar} carregando={salvando} disabled={!r.data}>{a.concluir}</Botao>
      </div>
    </div>
  )
}

function ListaModelos({ modelos, onExcluir }: { modelos: ModeloPrescricao[]; onExcluir: (m: ModeloPrescricao) => void }) {
  const a = useT().agenda
  return (
    <div className="text-sm">
      <div className="mb-1.5 text-xs font-medium text-slate-500">{a.modelosSalvos}</div>
      <ul className="flex flex-wrap gap-1.5">
        {modelos.map((m) => (
          <li key={m.id} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-3 pr-1">
            {m.nome}
            <button type="button" onClick={() => onExcluir(m)} aria-label={`${a.excluirModeloRotulo}: ${m.nome}`} className="rounded-full p-1 text-slate-400 hover:bg-red-50 hover:text-red-700">
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CartaoBloco({
  bloco,
  indice,
  listaSugestoes,
  focarId,
  onAlterar,
  onRemover,
  onAdicionarExercicio,
}: {
  bloco: BlocoPrescricao
  indice: number
  listaSugestoes: string
  focarId: string | null
  onAlterar: (f: (b: BlocoPrescricao) => BlocoPrescricao) => void
  onRemover: () => void
  onAdicionarExercicio: (depoisDe?: string) => void
}) {
  const a = useT().agenda
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: bloco.id })
  const nome = bloco.nome || `${a.bloco} ${indice + 1}`
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function soltarExercicio(ev: DragEndEvent) {
    const { active, over } = ev
    if (!over || active.id === over.id) return
    onAlterar((b) => ({ ...b, exercicios: mover(b.exercicios, b.exercicios.findIndex((e) => e.id === active.id), b.exercicios.findIndex((e) => e.id === over.id)) }))
  }

  const alterarExercicio = (id: string, parcial: Partial<ExercicioBloco>) =>
    onAlterar((b) => ({ ...b, exercicios: b.exercicios.map((e) => (e.id === id ? { ...e, ...parcial } : e)) }))

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={clsx('rounded-xl border bg-white', isDragging ? 'relative z-10 border-brand shadow-lg' : 'border-slate-200')}
    >
      <header className="flex items-center gap-1.5 border-b border-slate-100 px-2 py-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={a.arrastarBloco(nome)}
          className="cursor-grab touch-none rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>
        <input
          value={bloco.nome}
          onChange={(e) => onAlterar((b) => ({ ...b, nome: e.target.value }))}
          placeholder={a.exBloco}
          aria-label={a.nomeBloco(indice + 1)}
          list={listaSugestoes}
          maxLength={60}
          autoFocus={focarId === `bloco-${bloco.id}`}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-semibold hover:border-slate-200 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
        />
        <span className="shrink-0 text-xs text-slate-400">{a.exerciciosN(bloco.exercicios.filter((e) => e.nome.trim()).length)}</span>
        <button type="button" onClick={onRemover} aria-label={a.removerBloco(nome)} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700">
          <Trash2 className="size-4" />
        </button>
      </header>

      <div className="px-2 pb-2 pt-1.5">
        {bloco.exercicios.length > 0 && (
          <div className="mb-1 hidden grid-cols-[1.75rem_1fr_4rem_5.5rem_5.5rem_2rem] gap-1.5 px-0.5 text-xs font-medium text-slate-500 sm:grid">
            <span />
            <span>{a.nomeExercicio}</span>
            <span>{a.seriesCurto}</span>
            <span>{a.repsCurto}</span>
            <span>{a.cargaKg}</span>
            <span />
          </div>
        )}
        <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={soltarExercicio}>
          <SortableContext items={bloco.exercicios.map((e) => e.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-1.5">
              {bloco.exercicios.map((e) => (
                <LinhaExercicio
                  key={e.id}
                  exercicio={e}
                  focar={focarId === `ex-${e.id}`}
                  onAlterar={(parcial) => alterarExercicio(e.id, parcial)}
                  onRemover={() => onAlterar((b) => ({ ...b, exercicios: b.exercicios.filter((x) => x.id !== e.id) }))}
                  onEnter={() => onAdicionarExercicio(e.id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
        {bloco.exercicios.length < LIMITE_EXERCICIOS_BLOCO && (
          <button
            type="button"
            onClick={() => onAdicionarExercicio()}
            className="mt-1.5 inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium text-brand-texto hover:bg-brand-soft"
          >
            <Plus className="size-4" aria-hidden /> {a.maisExercicio}
          </button>
        )}
      </div>
    </section>
  )
}

function LinhaExercicio({
  exercicio: e,
  focar,
  onAlterar,
  onRemover,
  onEnter,
}: {
  exercicio: ExercicioBloco
  focar: boolean
  onAlterar: (parcial: Partial<ExercicioBloco>) => void
  onRemover: () => void
  onEnter: () => void
}) {
  const t = useT()
  const a = t.agenda
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: e.id })
  const nome = e.nome || a.nomeExercicio

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={clsx('flex items-start gap-1.5 rounded-lg', isDragging && 'relative z-10 bg-white shadow-md ring-1 ring-brand')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={a.arrastarExercicio(nome)}
        className="mt-1 cursor-grab touch-none rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5 sm:grid-cols-[1fr_4rem_5.5rem_5.5rem]">
        <input
          value={e.nome}
          onChange={(ev) => onAlterar({ nome: ev.target.value })}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault()
              onEnter()
            }
          }}
          placeholder={a.exExercicio}
          aria-label={a.nomeExercicio}
          maxLength={200}
          autoFocus={focar}
          className={clsx(estiloCompacto, 'col-span-3 sm:col-span-1')}
        />
        <NumeroCompacto valor={e.series} onChange={(v) => onAlterar({ series: v == null ? null : Math.round(v) })} rotulo={a.seriesCurto} max={100} />
        <input
          value={e.repeticoes}
          onChange={(ev) => onAlterar({ repeticoes: ev.target.value })}
          placeholder={a.repsCurto}
          aria-label={a.repsCurto}
          maxLength={20}
          className={clsx(estiloCompacto, 'tabular-nums placeholder:text-xs sm:placeholder:text-transparent')}
        />
        <NumeroCompacto valor={e.cargaKg} onChange={(v) => onAlterar({ cargaKg: v })} rotulo={a.cargaKg} max={1000} />
      </div>
      <button type="button" onClick={onRemover} aria-label={`${t.comum.acoes.excluir}: ${nome}`} className="mt-1 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700">
        <Trash2 className="size-4" />
      </button>
    </li>
  )
}

/** Campo numérico pequeno (aceita vírgula). Sem rótulo visível: o rótulo fica no cabeçalho da tabela e no placeholder do celular. */
function NumeroCompacto({ valor, onChange, rotulo, max }: { valor: number | null; onChange: (v: number | null) => void; rotulo: string; max: number }) {
  const formatar = (v: number | null) => (v == null ? '' : String(v).replace('.', separadorDecimal()))
  const [texto, setTexto] = useState(formatar(valor))
  const ultimo = useRef(valor)
  useEffect(() => {
    if (valor !== ultimo.current) {
      ultimo.current = valor
      setTexto(formatar(valor))
    }
  }, [valor])

  function alterar(t: string) {
    const limpo = t.replace(/[^\d,.]/g, '')
    setTexto(limpo)
    const n = limpo === '' ? null : Number(limpo.replace(',', '.'))
    const final = n == null || Number.isNaN(n) ? null : Math.min(max, Math.max(0, n))
    ultimo.current = final
    onChange(final)
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      value={texto}
      onChange={(ev) => alterar(ev.target.value)}
      placeholder={rotulo}
      aria-label={rotulo}
      className={clsx(estiloCompacto, 'tabular-nums placeholder:text-xs sm:placeholder:text-transparent')}
    />
  )
}
