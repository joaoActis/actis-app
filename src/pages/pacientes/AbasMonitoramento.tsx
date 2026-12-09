// Abas "Dor" e "Carga" do perfil do paciente.
import clsx from 'clsx'
import { Info, Pencil, Plus } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPaciente } from '../../agenda/hooks'
import { caminhoRegistrosDor, excluirRegistroDor, salvarRegistroDor } from '../../agenda/servicoAgenda'
import { useClinica } from '../../clinica/ClinicaProvider'
import { AreaTexto, Botao, Campo, Carregando, EntradaNumero, estiloEntrada, Modal } from '../../components/form'
import { Cartao } from '../../components/ui'
import { sessaoRealizada } from '../../domain/agenda/calculos'
import {
  faixaAcwr,
  faixaPse,
  JANELA_CRONICA,
  LOCAIS_DOR,
  serieCarga,
  serieDor,
  type DiaCarga,
  type PontoDorDiario,
  type RegistroDor,
} from '../../domain/monitoramento'
import { localeAtual, t as textos, useT } from '../../i18n'
import { dataCurta, formatarData, hoje } from '../../lib/datas'
import { useColecao } from '../../lib/useFirestore'
import { CartaoCargaSemanal, CartaoDorSessoes } from './AbasSessoes'
import { usePaciente } from './PerfilPaciente'

const AZUL = '#257de0'
const LARANJA = '#e0620f'
const GRAFITE = '#4b5563'
const TINTA = '#666666'
const GRADE = '#ececec'

const num = (v: number | null | undefined, casas = 1) => (v == null ? '—' : v.toLocaleString(localeAtual(), { maximumFractionDigits: casas }))
const nomeLocal = (k: string) => textos().monitoramento.locais[k] ?? k

const eixoX = {
  dataKey: 'data',
  tickFormatter: dataCurta,
  tick: { fontSize: 11, fill: TINTA },
  axisLine: { stroke: '#d4d4d4' },
  tickLine: false,
  minTickGap: 24,
} as const
const eixoY = { tick: { fontSize: 11, fill: TINTA }, axisLine: false, tickLine: false } as const

// ── Peças comuns ──

/** Botão (i) que abre a explicação e os valores de referência do gráfico. */
function InfoGrafico({ titulo, descricao, referencia }: { titulo: string; descricao: string; referencia: string }) {
  const m = useT().monitoramento
  const [aberto, setAberto] = useState(false)
  const id = useId()
  return (
    <span className="relative">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        aria-label={m.info(titulo)}
        onClick={() => setAberto((a) => !a)}
        className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <Info className="size-4" />
      </button>
      {aberto && (
        <div id={id} role="note" className="absolute right-0 top-9 z-20 w-72 rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 shadow-lg">
          <p>{descricao}</p>
          <p className="mt-2 font-semibold text-slate-900">{m.referencia}</p>
          <p>{referencia}</p>
        </div>
      )}
    </span>
  )
}

function CartaoGrafico({ titulo, info, legenda, children }: { titulo: string; info?: ReactNode; legenda?: ReactNode; children: ReactNode }) {
  return (
    <Cartao>
      <figure>
        <figcaption className="mb-3">
          <div className="flex items-start justify-between gap-2">
            <span className="font-medium">{titulo}</span>
            {info}
          </div>
          {legenda && <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={{ color: TINTA }}>{legenda}</div>}
        </figcaption>
        {children}
      </figure>
    </Cartao>
  )
}

function ItemLegenda({ cor, tipo, children }: { cor: string; tipo: 'barra' | 'linha' | 'tracejada' | 'ponto'; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <svg width="18" height="10" aria-hidden>
        {tipo === 'barra' && <rect x="5" y="0" width="8" height="10" rx="1.5" fill={cor} />}
        {tipo === 'linha' && <line x1="0" y1="5" x2="18" y2="5" stroke={cor} strokeWidth="2" />}
        {tipo === 'tracejada' && <line x1="0" y1="5" x2="18" y2="5" stroke={cor} strokeWidth="2" strokeDasharray="4 3" />}
        {tipo === 'ponto' && (
          <>
            <line x1="0" y1="5" x2="18" y2="5" stroke={cor} strokeWidth="2" />
            <circle cx="9" cy="5" r="3.5" fill={cor} stroke="#fff" strokeWidth="1.5" />
          </>
        )}
      </svg>
      {children}
    </span>
  )
}

function Dica({ titulo, linhas }: { titulo: string; linhas: [string, string, string?][] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{titulo}</div>
      {linhas.map(([cor, rotulo, valor]) => (
        <div key={rotulo} className="flex items-center gap-2">
          {cor && <span className="inline-block size-2.5 rounded-sm" style={{ background: cor }} aria-hidden />}
          <span>{rotulo}{valor != null && ':'}</span>
          {valor != null && <strong className="tabular-nums">{valor}</strong>}
        </div>
      ))}
    </div>
  )
}

// ══════════════ Aba Dor ══════════════

export function AbaDor() {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const { dados: sessoes, carregando } = useSessoesPaciente(clinica.id, paciente.id)
  const m = useT().monitoramento
  if (carregando) return <Carregando />
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <CartaoDorSessoes sessoes={sessoes} titulo={m.dorSessoes} />
      <MonitoramentoDor />
    </div>
  )
}

function DicaDor({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as PontoDorDiario
  const m = textos().monitoramento
  return (
    <Dica
      titulo={formatarData(p.data)}
      linhas={[
        [AZUL, m.dorDiaria, `${num(p.valor)}${p.registros > 1 ? ` (${p.registros})` : ''}`],
        [LARANJA, m.media7, num(p.media7)],
        [GRAFITE, m.cv7, p.cv7 == null ? '—' : `${num(p.cv7)}%`],
      ]}
    />
  )
}

function MonitoramentoDor() {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const m = useT().monitoramento
  const { dados: registros, carregando } = useColecao<RegistroDor>(caminhoRegistrosDor(clinica.id, paciente.id), 'data', 'desc')
  const [filtro, setFiltro] = useState('')
  const [editando, setEditando] = useState<RegistroDor | 'novo' | null>(null)
  const idFiltro = useId()

  const usados = new Set(registros.map((r) => r.local))
  const serie = serieDor(registros, filtro || undefined)
  const lista = registros.filter((r) => !filtro || r.local === filtro)

  return (
    <Cartao>
      <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-medium">{m.monitoramentoDor}</h2>
        <Botao onClick={() => setEditando('novo')} disabled={!paciente.ativo} className="px-3 py-1.5">
          <Plus className="size-4" aria-hidden /> {m.novoRegistro}
        </Botao>
      </div>
      <p className="mb-3 text-xs text-slate-500">{m.monitoramentoDorNota}</p>

      {carregando ? (
        <Carregando />
      ) : registros.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{m.semRegistros}</p>
      ) : (
        <>
          <div className="mb-3 max-w-xs">
            <label htmlFor={idFiltro} className="mb-1 block text-xs font-medium text-slate-600">{m.filtrarLocal}</label>
            <select id={idFiltro} value={filtro} onChange={(e) => setFiltro(e.target.value)} className={clsx(estiloEntrada, 'border-slate-300 py-1.5')}>
              <option value="">{m.todosLocais}</option>
              {Object.entries(LOCAIS_DOR).map(([regiao, locais]) => {
                const comDados = locais.filter((l) => usados.has(l))
                if (!comDados.length) return null
                return (
                  <optgroup key={regiao} label={m.regioes[regiao]}>
                    {comDados.map((l) => <option key={l} value={l}>{nomeLocal(l)}</option>)}
                  </optgroup>
                )
              })}
            </select>
          </div>

          {serie.length === 0 ? (
            <p className="text-sm text-slate-500">{m.semRegistrosLocal}</p>
          ) : (
            <>
              <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={{ color: TINTA }}>
                <ItemLegenda cor={AZUL} tipo="ponto">{m.dorDiaria}</ItemLegenda>
                <ItemLegenda cor={LARANJA} tipo="tracejada">{m.media7}</ItemLegenda>
              </div>
              <div className="h-56 w-full" role="img" aria-label={m.graficoDor}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie} margin={{ top: 10, right: 12, bottom: 4, left: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRADE} />
                    <XAxis {...eixoX} padding={{ left: 12, right: 12 }} />
                    <YAxis {...eixoY} domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} width={28} />
                    <Tooltip content={(p) => <DicaDor {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
                    <Line dataKey="valor" stroke={AZUL} strokeWidth={2} dot={{ r: 4, fill: AZUL, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
                    <Line dataKey="media7" stroke={LARANJA} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 text-xs" style={{ color: TINTA }}>
                <ItemLegenda cor={GRAFITE} tipo="ponto">{m.cv7}</ItemLegenda>
              </div>
              <div className="h-32 w-full" role="img" aria-label={m.graficoCv}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRADE} />
                    <XAxis {...eixoX} padding={{ left: 12, right: 12 }} />
                    <YAxis {...eixoY} width={36} tickFormatter={(v: number) => `${v}%`} />
                    <Tooltip content={(p) => <DicaDor {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
                    <Line dataKey="cv7" stroke={GRAFITE} strokeWidth={2} connectNulls dot={{ r: 3, fill: GRAFITE, stroke: '#fff', strokeWidth: 1.5 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-xs text-slate-500">{m.cvNota}</p>
            </>
          )}

          <h3 className="mb-1 mt-5 text-sm font-medium">{m.registros}</h3>
          <ul className="divide-y divide-slate-100 text-sm">
            {lista.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-2">
                <span className="w-24 shrink-0 tabular-nums text-slate-600">{formatarData(r.data)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{nomeLocal(r.local)}</span>
                  {r.obs && <span className="block truncate text-xs text-slate-500">{r.obs}</span>}
                </span>
                <strong className="tabular-nums">{num(r.valor)}</strong>
                <button type="button" onClick={() => setEditando(r)} aria-label={`${m.editarRegistro}: ${formatarData(r.data)}, ${nomeLocal(r.local)}`} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                  <Pencil className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {editando && <ModalRegistroDor registro={editando === 'novo' ? null : editando} onFechar={() => setEditando(null)} />}
    </Cartao>
  )
}

function ModalRegistroDor({ registro, onFechar }: { registro: RegistroDor | null; onFechar: () => void }) {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const usuario = useUsuario()
  const m = useT().monitoramento
  const [valor, setValor] = useState<number | null>(registro?.valor ?? null)
  const [data, setData] = useState(registro?.data ?? hoje())
  const [local, setLocal] = useState(registro?.local ?? '')
  const [obs, setObs] = useState(registro?.obs ?? '')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const idLocal = useId()

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (valor == null || !data || !local) return setErro(m.obrigatorios)
    if (valor < 0 || valor > 10) return setErro(m.valorInvalido)
    setSalvando(true)
    try {
      await salvarRegistroDor(clinica.id, paciente.id, usuario.uid, { valor, data, local, obs }, registro?.id)
      onFechar()
    } catch {
      setErro(m.erroSalvar)
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!registro || !window.confirm(m.confirmarExcluir)) return
    setSalvando(true)
    try {
      await excluirRegistroDor(clinica.id, paciente.id, registro.id)
      onFechar()
    } catch {
      setErro(m.erroSalvar)
      setSalvando(false)
    }
  }

  return (
    <Modal aberto onFechar={onFechar} titulo={registro ? m.editarRegistro : m.novoRegistro} largura="max-w-lg">
      <form onSubmit={salvar} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <EntradaNumero rotulo={`${m.valor} *`} valor={valor} onChange={setValor} min={0} max={10} />
          <Campo rotulo={`${m.data} *`} type="date" value={data} max={hoje()} onChange={(e) => setData(e.target.value)} required />
        </div>
        <div>
          <label htmlFor={idLocal} className="mb-1.5 block text-sm font-medium text-slate-700">{m.local} *</label>
          <select id={idLocal} value={local} onChange={(e) => setLocal(e.target.value)} required className={clsx(estiloEntrada, 'border-slate-300')}>
            <option value="" disabled>{m.escolhaLocal}</option>
            {Object.entries(LOCAIS_DOR).map(([regiao, locais]) => (
              <optgroup key={regiao} label={m.regioes[regiao]}>
                {locais.map((l) => <option key={l} value={l}>{nomeLocal(l)}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <AreaTexto rotulo={m.observacoes} rows={3} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={2000} />
        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {registro ? (
            <Botao variante="secundario" onClick={excluir} disabled={salvando} className="text-red-700">{m.excluir}</Botao>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Botao variante="secundario" onClick={onFechar} disabled={salvando}>{m.cancelar}</Botao>
            <Botao type="submit" carregando={salvando}>{m.salvar}</Botao>
          </div>
        </div>
      </form>
    </Modal>
  )
}

// ══════════════ Aba Carga ══════════════

const PERIODOS = [30, 90, 0] as const

export function AbaCarga() {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const { dados: sessoes, carregando } = useSessoesPaciente(clinica.id, paciente.id)
  const m = useT().monitoramento
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]>(90)
  if (carregando) return <Carregando />

  // As médias usam todo o histórico; o período só recorta o que aparece.
  const todos = serieCarga(sessoes.filter(sessaoRealizada), hoje())
  const dias = periodo ? todos.slice(-periodo) : todos

  if (!todos.length) {
    return (
      <div className="space-y-6">
        <Cartao><p className="text-sm text-slate-500">{m.semCarga}</p></Cartao>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={m.periodo}>
        <span className="text-sm text-slate-600">{m.periodo}:</span>
        {PERIODOS.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={periodo === p}
            onClick={() => setPeriodo(p)}
            className={clsx('rounded-full border px-3 py-1 text-sm', periodo === p ? 'border-brand bg-brand/10 font-medium text-brand-texto' : 'border-slate-300 bg-white hover:bg-slate-50')}
          >
            {p ? m.dias(p) : m.tudo}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <GraficoSpse dias={dias} />
        <GraficoPse dias={dias} />
        <GraficoCv dias={dias} />
        <GraficoAcwr dias={dias} />
      </div>

      <TabelaDias dias={dias} />
      <CartaoCargaSemanal sessoes={sessoes} />
    </div>
  )
}

function DicaCarga({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as DiaCarga
  const m = textos().monitoramento
  const linhas: [string, string, string?][] = d.sessoes
    ? [
        [AZUL, m.cargaDia, `${num(d.carga, 0)} ${m.ua}`],
        ['', `${m.sessoesDia(d.sessoes)} · ${m.minutos(d.minutos)} · ${m.pse} ${num(d.pse)}`],
      ]
    : [['', m.descanso]]
  linhas.push([LARANJA, m.mm7, d.mm7 == null ? '—' : `${num(d.mm7)} ${m.ua}`], [GRAFITE, m.mm20, d.mm20 == null ? '—' : `${num(d.mm20)} ${m.ua}`])
  return <Dica titulo={formatarData(d.data)} linhas={linhas} />
}

function GraficoSpse({ dias }: { dias: DiaCarga[] }) {
  const m = useT().monitoramento
  return (
    <CartaoGrafico
      titulo={m.g1Titulo}
      info={<InfoGrafico titulo={m.g1Titulo} descricao={m.g1Desc} referencia={m.g1Ref} />}
      legenda={
        <>
          <ItemLegenda cor={AZUL} tipo="barra">{m.cargaDia} ({m.ua})</ItemLegenda>
          <ItemLegenda cor={LARANJA} tipo="linha">{m.mm7}</ItemLegenda>
          <ItemLegenda cor={GRAFITE} tipo="linha">{m.mm20}</ItemLegenda>
        </>
      }
    >
      <div className="h-60 w-full" role="img" aria-label={m.g1Titulo}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={dias} margin={{ top: 10, right: 8, bottom: 4, left: 0 }} barCategoryGap="20%">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis {...eixoX} />
            <YAxis {...eixoY} width={44} />
            <Tooltip content={(p) => <DicaCarga {...(p as TooltipContentProps<number, string>)} />} cursor={{ fill: '#f4f4f4' }} />
            <Bar dataKey="carga" fill={AZUL} fillOpacity={0.75} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            <Line dataKey="mm7" stroke={LARANJA} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="mm20" stroke={GRAFITE} strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </CartaoGrafico>
  )
}

function DicaPse({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as DiaCarga
  const m = textos().monitoramento
  return (
    <Dica
      titulo={formatarData(d.data)}
      linhas={[
        [AZUL, m.pse, d.pse == null ? m.descanso : `${num(d.pse)} (${m.faixasPse[faixaPse(d.pse)]})`],
        [LARANJA, m.pseMm7, num(d.pseMm7)],
      ]}
    />
  )
}

function GraficoPse({ dias }: { dias: DiaCarga[] }) {
  const m = useT().monitoramento
  const id = useId().replace(/:/g, '')
  return (
    <CartaoGrafico
      titulo={m.g2Titulo}
      info={<InfoGrafico titulo={m.g2Titulo} descricao={m.g2Desc} referencia={m.g2Ref} />}
      legenda={
        <>
          <ItemLegenda cor={AZUL} tipo="ponto">{m.pse}</ItemLegenda>
          <ItemLegenda cor={LARANJA} tipo="tracejada">{m.pseMm7}</ItemLegenda>
        </>
      }
    >
      <div className="h-60 w-full" role="img" aria-label={m.g2Titulo}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={dias} margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
            <defs>
              <linearGradient id={`pse-${id}`} x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#16a34a" />
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
            </defs>
            <ReferenceArea y1={1} y2={10} fill={`url(#pse-${id})`} fillOpacity={0.14} strokeOpacity={0} ifOverflow="hidden" />
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis {...eixoX} />
            <YAxis {...eixoY} domain={[1, 10]} ticks={[1, 3, 4, 6, 7, 8, 9, 10]} width={28} allowDataOverflow />
            <Tooltip content={(p) => <DicaPse {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
            <Line dataKey="pse" stroke={AZUL} strokeWidth={2} connectNulls dot={{ r: 3.5, fill: AZUL, stroke: '#fff', strokeWidth: 1.5 }} isAnimationActive={false} />
            <Line dataKey="pseMm7" stroke={LARANJA} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </CartaoGrafico>
  )
}

function DicaCv({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as DiaCarga
  const m = textos().monitoramento
  return <Dica titulo={formatarData(d.data)} linhas={[[AZUL, m.cvCarga, d.cv7 == null ? '—' : `${num(d.cv7)}%`], ['', `${m.mm7}: ${num(d.mm7)} ${m.ua}`]]} />
}

function GraficoCv({ dias }: { dias: DiaCarga[] }) {
  const m = useT().monitoramento
  const temDados = dias.some((d) => d.cv7 != null)
  return (
    <CartaoGrafico
      titulo={m.g3Titulo}
      info={<InfoGrafico titulo={m.g3Titulo} descricao={m.g3Desc} referencia={m.g3Ref} />}
      legenda={<ItemLegenda cor={AZUL} tipo="linha">{m.cvCarga}</ItemLegenda>}
    >
      {!temDados ? (
        <p className="text-sm text-slate-500">{m.precisaDias(7)}</p>
      ) : (
        <div className="h-60 w-full" role="img" aria-label={m.g3Titulo}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dias} margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRADE} />
              <XAxis {...eixoX} />
              <YAxis {...eixoY} width={40} tickFormatter={(v: number) => `${v}%`} />
              <Tooltip content={(p) => <DicaCv {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
              <Line dataKey="cv7" stroke={AZUL} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </CartaoGrafico>
  )
}

const FAIXAS_ACWR = [
  { de: 0, ate: 0.8, cor: '#94a3b8', faixa: 'reduzida' },
  { de: 0.8, ate: 1.3, cor: '#16a34a', faixa: 'controlada' },
  { de: 1.3, ate: 1.5, cor: '#f59e0b', faixa: 'atencao' },
  { de: 1.5, ate: 99, cor: '#dc2626', faixa: 'risco' },
] as const

function DicaAcwr({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as DiaCarga
  const m = textos().monitoramento
  return (
    <Dica
      titulo={formatarData(d.data)}
      linhas={[
        ['#191919', m.acwr, d.acwr == null ? '—' : `${num(d.acwr, 2)} (${m.faixasAcwr[faixaAcwr(d.acwr)]})`],
        ['', `${m.mm7}: ${num(d.mm7)} ${m.ua}`],
        ['', `${m.mm20}: ${num(d.mm20)} ${m.ua}`],
      ]}
    />
  )
}

function GraficoAcwr({ dias }: { dias: DiaCarga[] }) {
  const m = useT().monitoramento
  const valores = dias.map((d) => d.acwr).filter((v): v is number => v != null)
  const topo = Math.max(2, Math.ceil(Math.max(0, ...valores) * 2) / 2)
  return (
    <CartaoGrafico
      titulo={m.g4Titulo}
      info={<InfoGrafico titulo={m.g4Titulo} descricao={m.g4Desc} referencia={m.g4Ref} />}
      legenda={FAIXAS_ACWR.map((f) => (
        <span key={f.faixa} className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: f.cor, opacity: 0.6 }} aria-hidden />
          {f.faixa === 'reduzida' ? '< 0,8' : f.faixa === 'controlada' ? '0,8–1,3' : f.faixa === 'atencao' ? '1,3–1,5' : '> 1,5'} {m.faixasAcwr[f.faixa]}
        </span>
      ))}
    >
      {!valores.length ? (
        <p className="text-sm text-slate-500">{m.precisaDias(JANELA_CRONICA)}</p>
      ) : (
        <div className="h-60 w-full" role="img" aria-label={m.g4Titulo}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dias} margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
              {FAIXAS_ACWR.map((f) => (
                <ReferenceArea key={f.faixa} y1={f.de} y2={Math.min(f.ate, topo)} fill={f.cor} fillOpacity={0.12} strokeOpacity={0} ifOverflow="hidden" />
              ))}
              <CartesianGrid vertical={false} stroke={GRADE} />
              <XAxis {...eixoX} />
              <YAxis {...eixoY} domain={[0, topo]} width={32} tickFormatter={(v: number) => num(v, 1)} />
              <Tooltip content={(p) => <DicaAcwr {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
              <Line dataKey="acwr" stroke="#191919" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </CartaoGrafico>
  )
}

/** Os mesmos números dos gráficos, em tabela (só dias com sessão). */
function TabelaDias({ dias }: { dias: DiaCarga[] }) {
  const m = useT().monitoramento
  const comSessao = dias.filter((d) => d.sessoes > 0).reverse()
  return (
    <Cartao>
      <details>
        <summary className="cursor-pointer text-sm font-medium">{m.tabela}</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-medium">{m.data}</th>
                <th className="py-2 pr-3 text-right font-medium">{m.cargaDia}</th>
                <th className="py-2 pr-3 text-right font-medium">{m.pse}</th>
                <th className="py-2 pr-3 text-right font-medium">{m.mm7}</th>
                <th className="py-2 pr-3 text-right font-medium">{m.mm20}</th>
                <th className="py-2 pr-3 text-right font-medium">%CV</th>
                <th className="py-2 text-right font-medium">{m.acwr}</th>
              </tr>
            </thead>
            <tbody>
              {comSessao.map((d) => (
                <tr key={d.data} className="border-t border-slate-100 tabular-nums">
                  <td className="py-1.5 pr-3">{formatarData(d.data)}</td>
                  <td className="py-1.5 pr-3 text-right">{num(d.carga, 0)}</td>
                  <td className="py-1.5 pr-3 text-right">{num(d.pse)}</td>
                  <td className="py-1.5 pr-3 text-right">{num(d.mm7)}</td>
                  <td className="py-1.5 pr-3 text-right">{num(d.mm20)}</td>
                  <td className="py-1.5 pr-3 text-right">{d.cv7 == null ? '—' : `${num(d.cv7)}%`}</td>
                  <td className="py-1.5 text-right">{num(d.acwr, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Cartao>
  )
}
