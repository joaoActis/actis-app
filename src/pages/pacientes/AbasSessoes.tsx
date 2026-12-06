import { CalendarDays, CalendarPlus, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { Link } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPaciente } from '../../agenda/hooks'
import { caminhoPlanejamento, salvarPlanejamento } from '../../agenda/servicoAgenda'
import { ChipStatus } from '../../agenda/status'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Carregando } from '../../components/form'
import { Cartao } from '../../components/ui'
import { cargaDaSessao, cargaPorSemana, faseNaData, sessaoRealizada } from '../../domain/agenda/calculos'
import { adicionarDias, hora, nomeDiaCurto } from '../../domain/agenda/datas'
import { PLANEJAMENTO_VAZIO, type FasePlanejamento, type Planejamento, type SessaoAgenda } from '../../domain/agenda/tipos'
import { dataBR, dataCurta, hoje } from '../../lib/datas'
import { useDocumento } from '../../lib/useFirestore'
import { ModalAgendar, type PedidoAgendamento } from '../agenda/ModalAgendar'
import { usePaciente } from './PerfilPaciente'

// ——— Evoluções e prescrição ———

function ItemSessao({ s }: { s: SessaoAgenda }) {
  const data = s.inicio.slice(0, 10)
  const carga = cargaDaSessao(s.pse, s.duracaoMin)
  return (
    <li>
      <Link to={`/agenda/sessoes/${s.id}`} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:border-slate-300 hover:bg-slate-50">
        <div className="w-12 shrink-0 text-center">
          <div className="text-xs text-slate-500">{nomeDiaCurto(data)}</div>
          <div className="text-lg font-semibold leading-tight">{data.slice(8)}</div>
          <div className="text-xs text-slate-500">{dataCurta(data).slice(3)}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="tabular-nums text-slate-600">{hora(s.inicio)}</span>
            <ChipStatus status={s.status} />
          </div>
          {s.evolucaoTexto ? (
            <p className="mt-1 line-clamp-2 text-sm text-slate-700">{s.evolucaoTexto}</p>
          ) : (
            sessaoRealizada(s) && <p className="mt-1 text-sm text-amber-700">Evolução ainda não registrada</p>
          )}
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
            {s.prescricao?.length > 0 && <span>{s.prescricao.length} exercício{s.prescricao.length > 1 ? 's' : ''}</span>}
            {(s.dorAntes != null || s.dorDepois != null) && <span>Dor {s.dorAntes ?? '—'} → {s.dorDepois ?? '—'}</span>}
            {carga != null && <span>Carga {carga} UA</span>}
          </p>
        </div>
        <ChevronRight className="mt-1 size-4 shrink-0 text-slate-400" aria-hidden />
      </Link>
    </li>
  )
}

export function AbaEvolucoes() {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const { dados: sessoes, carregando } = useSessoesPaciente(clinica.id, paciente.id)
  const [pedido, setPedido] = useState<PedidoAgendamento | null>(null)
  const agora = `${hoje()}T00:00`
  const proximas = sessoes.filter((s) => s.status === 'agendada' && s.inicio >= agora).reverse()
  const historico = sessoes.filter((s) => !(s.status === 'agendada' && s.inicio >= agora) && s.status !== 'remarcada')

  if (carregando) return <Carregando />
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setPedido({ data: hoje(), horario: '08:00', pacienteId: paciente.id })} disabled={!paciente.ativo}>
          <CalendarPlus className="size-4" aria-hidden /> Agendar sessões
        </Botao>
        <Link to={`/agenda?paciente=${paciente.id}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
          <CalendarDays className="size-4" aria-hidden /> Ver na agenda
        </Link>
      </div>

      {proximas.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Próximas sessões ({proximas.length})</h2>
          <ul className="space-y-2">{proximas.slice(0, 5).map((s) => <ItemSessao key={s.id} s={s} />)}</ul>
          {proximas.length > 5 && <p className="mt-2 text-sm text-slate-500">e mais {proximas.length - 5} na agenda.</p>}
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Histórico de sessões</h2>
        {historico.length ? (
          <ul className="space-y-2">{historico.map((s) => <ItemSessao key={s.id} s={s} />)}</ul>
        ) : (
          <p className="text-sm text-slate-500">Nenhuma sessão passada. As evoluções e prescrições aparecem aqui conforme as sessões forem registradas.</p>
        )}
      </section>

      <ModalAgendar pedido={pedido} onFechar={() => setPedido(null)} pacientes={[{ id: paciente.id, nome: paciente.nome }]} />
    </div>
  )
}

// ——— Dor e carga ———

const COR_ANTES = '#257de0'
const COR_DEPOIS = '#f47230'
const TINTA = '#666666'

function Marcador({ forma, cor }: { forma: 'circulo' | 'quadrado'; cor: string }) {
  return (
    <svg width="12" height="12" aria-hidden>
      {forma === 'circulo' ? <circle cx="6" cy="6" r="4.5" fill={cor} /> : <rect x="1.5" y="1.5" width="9" height="9" rx="1.5" fill={cor} />}
    </svg>
  )
}

function ponto(forma: 'circulo' | 'quadrado', cor: string, r: number) {
  return function P({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) {
    if (cx == null || cy == null) return <g key={index} />
    return forma === 'circulo' ? (
      <circle key={index} cx={cx} cy={cy} r={r} fill={cor} stroke="#fff" strokeWidth={2} />
    ) : (
      <rect key={index} x={cx - r} y={cy - r} width={r * 2} height={r * 2} rx={1.5} fill={cor} stroke="#fff" strokeWidth={2} />
    )
  }
}

function rotuloUltimo(total: number) {
  return function R({ x, y, value, index }: { x?: number | string; y?: number | string; value?: unknown; index?: number }) {
    if (index !== total - 1 || value == null) return null
    return <text x={Number(x) + 10} y={Number(y)} dy={4} fontSize={12} fill="#191919" fontWeight={600}>{String(value).replace('.', ',')}</text>
  }
}

interface PontoDor { id: string; data: string; antes: number | null; depois: number | null }

function DicaDor({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as PontoDor
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{dataBR(p.data)}</div>
      <div className="flex items-center gap-2"><Marcador forma="circulo" cor={COR_ANTES} /> Antes: <strong>{p.antes ?? '—'}</strong></div>
      <div className="flex items-center gap-2"><Marcador forma="quadrado" cor={COR_DEPOIS} /> Depois: <strong>{p.depois ?? '—'}</strong></div>
    </div>
  )
}

function DicaCarga({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as { semana: string; carga: number; sessoes: number }
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">Semana de {dataBR(p.semana)}</div>
      <div>Carga: <strong>{p.carga.toLocaleString('pt-BR')} UA</strong></div>
      <div className="text-slate-500">{p.sessoes} sessão(ões)</div>
    </div>
  )
}

export function AbaDorCarga() {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const { dados: sessoes, carregando } = useSessoesPaciente(clinica.id, paciente.id)
  if (carregando) return <Carregando />

  const realizadas = sessoes.filter(sessaoRealizada).slice().reverse()
  const dor: PontoDor[] = realizadas
    .filter((s) => s.dorAntes != null || s.dorDepois != null)
    .map((s) => ({ id: s.id, data: s.inicio.slice(0, 10), antes: s.dorAntes, depois: s.dorDepois }))
  const carga = cargaPorSemana(realizadas)
  const dataPorId = new Map(dor.map((p) => [p.id, p.data]))

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Cartao>
        <figure>
          <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">Dor por sessão (0–10)</span>
            <span className="flex items-center gap-4 text-xs" style={{ color: TINTA }}>
              <span className="flex items-center gap-1.5"><Marcador forma="circulo" cor={COR_ANTES} /> Antes</span>
              <span className="flex items-center gap-1.5"><Marcador forma="quadrado" cor={COR_DEPOIS} /> Depois</span>
            </span>
          </figcaption>
          {dor.length === 0 ? (
            <p className="text-sm text-slate-500">Registre a dor antes e depois nas sessões realizadas para ver o gráfico.</p>
          ) : (
            <>
              <div className="h-60 w-full" role="img" aria-label="Gráfico da dor antes e depois de cada sessão. Os valores estão na tabela abaixo.">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dor} margin={{ top: 12, right: 36, bottom: 4, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="#ececec" />
                    <XAxis dataKey="id" tickFormatter={(id: string) => dataCurta(dataPorId.get(id) ?? '')} tick={{ fontSize: 11, fill: TINTA }} axisLine={{ stroke: '#d4d4d4' }} tickLine={false} padding={{ left: 16, right: 16 }} />
                    <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 11, fill: TINTA }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip content={(p) => <DicaDor {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
                    <Line type="linear" dataKey="antes" stroke={COR_ANTES} strokeWidth={2} dot={ponto('circulo', COR_ANTES, 5)} activeDot={ponto('circulo', COR_ANTES, 7)} connectNulls isAnimationActive={false}>
                      <LabelList dataKey="antes" content={rotuloUltimo(dor.length)} />
                    </Line>
                    <Line type="linear" dataKey="depois" stroke={COR_DEPOIS} strokeWidth={2} dot={ponto('quadrado', COR_DEPOIS, 5)} activeDot={ponto('quadrado', COR_DEPOIS, 7)} connectNulls isAnimationActive={false}>
                      <LabelList dataKey="depois" content={rotuloUltimo(dor.length)} />
                    </Line>
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <table className="mt-4 w-full text-sm">
                <caption className="sr-only">Dor antes e depois por sessão</caption>
                <thead className="text-left text-xs text-slate-500">
                  <tr><th className="py-2 pr-4 font-medium">Data</th><th className="py-2 pr-4 text-right font-medium">Antes</th><th className="py-2 text-right font-medium">Depois</th></tr>
                </thead>
                <tbody>
                  {dor.slice().reverse().map((p) => (
                    <tr key={p.id} className="border-t border-slate-100">
                      <td className="py-2 pr-4">{dataBR(p.data)}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{p.antes ?? '—'}</td>
                      <td className="py-2 text-right tabular-nums">{p.depois ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </figure>
      </Cartao>

      <Cartao>
        <figure>
          <figcaption className="mb-1 font-medium">Carga semanal (UA)</figcaption>
          <p className="mb-3 text-xs text-slate-500">Soma de PSE × minutos das sessões realizadas em cada semana (segunda a domingo).</p>
          {carga.length === 0 ? (
            <p className="text-sm text-slate-500">Registre a PSE nas sessões realizadas para ver a carga.</p>
          ) : (
            <>
              <div className="h-60 w-full" role="img" aria-label="Gráfico de barras da carga semanal. Os valores estão na tabela abaixo.">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={carga} margin={{ top: 20, right: 8, bottom: 4, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="#ececec" />
                    <XAxis dataKey="semana" tickFormatter={dataCurta} tick={{ fontSize: 11, fill: TINTA }} axisLine={{ stroke: '#d4d4d4' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: TINTA }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip content={(p) => <DicaCarga {...(p as TooltipContentProps<number, string>)} />} cursor={{ fill: '#f4f4f4' }} />
                    <Bar dataKey="carga" fill={COR_ANTES} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}>
                      <LabelList dataKey="carga" content={rotuloBarraUltima(carga.length)} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <table className="mt-4 w-full text-sm">
                <caption className="sr-only">Carga por semana</caption>
                <thead className="text-left text-xs text-slate-500">
                  <tr><th className="py-2 pr-4 font-medium">Semana de</th><th className="py-2 pr-4 text-right font-medium">Sessões</th><th className="py-2 text-right font-medium">Carga</th></tr>
                </thead>
                <tbody>
                  {carga.slice().reverse().map((c) => (
                    <tr key={c.semana} className="border-t border-slate-100">
                      <td className="py-2 pr-4">{dataBR(c.semana)} a {dataBR(adicionarDias(c.semana, 6))}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{c.sessoes}</td>
                      <td className="py-2 text-right tabular-nums">{c.carga.toLocaleString('pt-BR')} UA</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </figure>
      </Cartao>
    </div>
  )
}

function rotuloBarraUltima(total: number) {
  return function R({ x, y, width, value, index }: { x?: number | string; y?: number | string; width?: number | string; value?: unknown; index?: number }) {
    if (index !== total - 1 || value == null) return null
    return <text x={Number(x) + Number(width) / 2} y={Number(y) - 6} textAnchor="middle" fontSize={12} fill="#191919" fontWeight={600}>{Number(value).toLocaleString('pt-BR')}</text>
  }
}

// ——— Planejamento ———

const novaFase = (inicio: string): FasePlanejamento => ({ id: crypto.randomUUID(), nome: '', inicio, fim: adicionarDias(inicio, 27), objetivos: '' })

export function AbaPlanejamento() {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const { dados, carregando } = useDocumento<Planejamento & { id: string }>(caminhoPlanejamento(clinica.id, paciente.id))
  if (carregando) return <Carregando />
  const inicial: Planejamento = dados
    ? { metaCurto: dados.metaCurto ?? '', metaMedio: dados.metaMedio ?? '', metaLongo: dados.metaLongo ?? '', fases: dados.fases ?? [] }
    : PLANEJAMENTO_VAZIO
  return <FormPlanejamento key={paciente.id} inicial={inicial} />
}

function FormPlanejamento({ inicial }: { inicial: Planejamento }) {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const usuario = useUsuario()
  const [p, setP] = useState(inicial)
  const [base, setBase] = useState(inicial)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)
  const alterado = JSON.stringify(p) !== JSON.stringify(base)
  const faseAtual = faseNaData(p.fases, hoje())

  useEffect(() => {
    if (!alterado) return
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [alterado])

  const set = (parcial: Partial<Planejamento>) => {
    setMensagem(null)
    setP((a) => ({ ...a, ...parcial }))
  }
  const setFase = (i: number, parcial: Partial<FasePlanejamento>) => set({ fases: p.fases.map((f, j) => (j === i ? { ...f, ...parcial } : f)) })

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const invalida = p.fases.findIndex((f) => !f.nome.trim() || !f.inicio || !f.fim || f.fim < f.inicio)
    if (invalida >= 0) {
      setMensagem({ tipo: 'erro', texto: `Fase ${invalida + 1}: preencha o nome e verifique se o fim é depois do início.` })
      return
    }
    setSalvando(true)
    try {
      const final = { ...p, fases: [...p.fases].sort((a, b) => a.inicio.localeCompare(b.inicio)) }
      await salvarPlanejamento(clinica.id, paciente.id, usuario.uid, final)
      setP(final)
      setBase(final)
      setMensagem({ tipo: 'sucesso', texto: 'Planejamento salvo.' })
    } catch {
      setMensagem({ tipo: 'erro', texto: 'Não foi possível salvar. Tente novamente.' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-6">
      {faseAtual && (
        <Alerta tipo="info">
          Fase atual: <strong>{faseAtual.nome}</strong> ({dataBR(faseAtual.inicio)} a {dataBR(faseAtual.fim)})
        </Alerta>
      )}
      <Cartao>
        <h2 className="mb-3 font-semibold">Metas</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <AreaTexto rotulo="Curto prazo" rows={4} value={p.metaCurto} onChange={(e) => set({ metaCurto: e.target.value })} maxLength={5000} />
          <AreaTexto rotulo="Médio prazo" rows={4} value={p.metaMedio} onChange={(e) => set({ metaMedio: e.target.value })} maxLength={5000} />
          <AreaTexto rotulo="Longo prazo" rows={4} value={p.metaLongo} onChange={(e) => set({ metaLongo: e.target.value })} maxLength={5000} />
        </div>
      </Cartao>

      <Cartao>
        <h2 className="font-semibold">Fases do tratamento</h2>
        <p className="mb-3 text-sm text-slate-500">As fases aparecem na agenda quando você filtra por este paciente.</p>
        {p.fases.length === 0 && <p className="mb-3 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">Nenhuma fase cadastrada.</p>}
        <ol className="space-y-3">
          {p.fases.map((f, i) => (
            <li key={f.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-end gap-2">
                <Campo rotulo={`Fase ${i + 1}`} value={f.nome} onChange={(e) => setFase(i, { nome: e.target.value })} placeholder="Ex.: Controle de dor e mobilidade" maxLength={120} className="min-w-0 flex-1" />
                <button type="button" onClick={() => set({ fases: p.fases.filter((_, j) => j !== i) })} aria-label={`Remover fase ${i + 1}`} className="mb-0.5 rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <Campo rotulo="Início" type="date" value={f.inicio} onChange={(e) => setFase(i, { inicio: e.target.value })} />
                <Campo rotulo="Fim" type="date" value={f.fim} onChange={(e) => setFase(i, { fim: e.target.value })} erro={f.fim && f.inicio && f.fim < f.inicio ? 'O fim deve ser depois do início.' : undefined} />
              </div>
              <AreaTexto rotulo="Objetivos e critérios para avançar" rows={2} value={f.objetivos} onChange={(e) => setFase(i, { objetivos: e.target.value })} maxLength={3000} className="mt-2" />
            </li>
          ))}
        </ol>
        <Botao
          variante="secundario"
          className="mt-3"
          disabled={p.fases.length >= 30}
          onClick={() => {
            const ultima = p.fases[p.fases.length - 1]
            set({ fases: [...p.fases, novaFase(ultima ? adicionarDias(ultima.fim, 1) : hoje())] })
          }}
        >
          <Plus className="size-4" aria-hidden /> Adicionar fase
        </Botao>
      </Cartao>

      <div className="sticky bottom-2 z-[5] flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
        {mensagem ? (
          <span role="status" className={mensagem.tipo === 'erro' ? 'text-sm text-red-700' : 'text-sm text-emerald-700'}>{mensagem.texto}</span>
        ) : (
          alterado && <span className="text-sm text-amber-700">Alterações não salvas</span>
        )}
        <Botao type="submit" carregando={salvando} disabled={!alterado}>Salvar planejamento</Botao>
      </div>
    </form>
  )
}
