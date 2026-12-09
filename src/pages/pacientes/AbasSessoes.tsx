import { CalendarDays, CalendarPlus, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { Link } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPaciente } from '../../agenda/hooks'
import { caminhoPlanejamento, salvarPlanejamento } from '../../agenda/servicoAgenda'
import { contarExercicios, prescricaoDaSessao } from '../../domain/agenda/prescricao'
import { ChipStatus } from '../../agenda/status'
import { useClinica } from '../../clinica/ClinicaProvider'
import { BotaoPdf } from '../../components/BotaoPdf'
import { Alerta, AreaTexto, Botao, Campo, Carregando } from '../../components/form'
import { Cartao } from '../../components/ui'
import { cargaDaSessao, cargaPorSemana, faseNaData, sessaoRealizada } from '../../domain/agenda/calculos'
import { adicionarDias, hora, nomeDiaCurto } from '../../domain/agenda/datas'
import { PLANEJAMENTO_VAZIO, type FasePlanejamento, type Planejamento, type SessaoAgenda } from '../../domain/agenda/tipos'
import { localeAtual, t as textos, useT } from '../../i18n'
import { formatarData, dataCurta, hoje } from '../../lib/datas'

const num = (v: number) => v.toLocaleString(localeAtual())
import { useDocumento } from '../../lib/useFirestore'
import { ModalAgendar, type PedidoAgendamento } from '../agenda/ModalAgendar'
import { usePaciente } from './PerfilPaciente'

// ——— Evoluções e prescrição ———

function ItemSessao({ s }: { s: SessaoAgenda }) {
  const data = s.inicio.slice(0, 10)
  const carga = cargaDaSessao(s.pse, s.duracaoMin)
  const nExercicios = contarExercicios(prescricaoDaSessao(s, '').blocos)
  const tp = useT().pacientes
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
            sessaoRealizada(s) && <p className="mt-1 text-sm text-amber-700">{tp.evolucaoPendente}</p>
          )}
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
            {s.objetivo && <span className="font-medium text-slate-700">{s.objetivo}</span>}
            {nExercicios > 0 && <span>{tp.nExercicios(nExercicios)}</span>}
            {(s.dorAntes != null || s.dorDepois != null) && <span>{tp.dor(String(s.dorAntes ?? '—'), String(s.dorDepois ?? '—'))}</span>}
            {carga != null && <span>{tp.cargaUA(num(carga))}</span>}
          </p>
        </div>
        <ChevronRight className="mt-1 size-4 shrink-0 text-slate-400" aria-hidden />
      </Link>
    </li>
  )
}

export function AbaEvolucoes() {
  const { clinica, membro } = useClinica()
  const { paciente } = usePaciente()
  const { dados: sessoes, carregando } = useSessoesPaciente(clinica.id, paciente.id)
  const [pedido, setPedido] = useState<PedidoAgendamento | null>(null)
  const tt = useT()
  const tp = tt.pacientes
  const agora = `${hoje()}T00:00`
  const proximas = sessoes.filter((s) => s.status === 'agendada' && s.inicio >= agora).reverse()
  const historico = sessoes.filter((s) => !(s.status === 'agendada' && s.inicio >= agora) && s.status !== 'remarcada')

  if (carregando) return <Carregando />
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setPedido({ data: hoje(), horario: '08:00', pacienteId: paciente.id })} disabled={!paciente.ativo}>
          <CalendarPlus className="size-4" aria-hidden /> {tp.agendarSessoes}
        </Botao>
        <Link to={`/agenda?paciente=${paciente.id}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-slate-50">
          <CalendarDays className="size-4" aria-hidden /> {tp.verNaAgenda}
        </Link>
      </div>

      {proximas.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">{tp.proximas(proximas.length)}</h2>
          <ul className="space-y-2">{proximas.slice(0, 5).map((s) => <ItemSessao key={s.id} s={s} />)}</ul>
          {proximas.length > 5 && <p className="mt-2 text-sm text-slate-500">{tp.eMais(proximas.length - 5)}</p>}
        </section>
      )}

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{tp.historico}</h2>
          {sessoes.some(sessaoRealizada) && (
            <BotaoPdf
              rotulo={tt.pdf.exportarHistorico}
              gerar={async () => {
                const { baixarHistoricoSessoes } = await import('../../pdf/relatorioSessoes')
                await baixarHistoricoSessoes({ clinica, pacienteNome: paciente.nome, sessoes, responsavel: { nome: membro.nome, registro: membro.registro } })
              }}
            />
          )}
        </div>
        {historico.length ? (
          <ul className="space-y-2">{historico.map((s) => <ItemSessao key={s.id} s={s} />)}</ul>
        ) : (
          <p className="text-sm text-slate-500">{tp.semHistorico}</p>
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
    return <text x={Number(x) + 10} y={Number(y)} dy={4} fontSize={12} fill="#191919" fontWeight={600}>{num(Number(value))}</text>
  }
}

interface PontoDor { id: string; data: string; antes: number | null; depois: number | null }

function DicaDor({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as PontoDor
  const tp = textos().pacientes
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{formatarData(p.data)}</div>
      <div className="flex items-center gap-2"><Marcador forma="circulo" cor={COR_ANTES} /> {tp.antes}: <strong>{p.antes ?? '—'}</strong></div>
      <div className="flex items-center gap-2"><Marcador forma="quadrado" cor={COR_DEPOIS} /> {tp.depois}: <strong>{p.depois ?? '—'}</strong></div>
    </div>
  )
}

function DicaCarga({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as { semana: string; carga: number; sessoes: number }
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{textos().pacientes.semanaDe(formatarData(p.semana))}</div>
      <div>{textos().pacientes.carga}: <strong>{num(p.carga)} {textos().pacientes.ua}</strong></div>
      <div className="text-slate-500">{textos().pacientes.nSessoes(p.sessoes)}</div>
    </div>
  )
}

/** Dor antes/depois de cada sessão realizada (gráfico + tabela). */
export function CartaoDorSessoes({ sessoes, titulo }: { sessoes: SessaoAgenda[]; titulo?: string }) {
  const tp = useT().pacientes
  const realizadas = sessoes.filter(sessaoRealizada).slice().reverse()
  const dor: PontoDor[] = realizadas
    .filter((s) => s.dorAntes != null || s.dorDepois != null)
    .map((s) => ({ id: s.id, data: s.inicio.slice(0, 10), antes: s.dorAntes, depois: s.dorDepois }))
  const dataPorId = new Map(dor.map((p) => [p.id, p.data]))

  return (
      <Cartao>
        <figure>
          <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{titulo ?? tp.dorPorSessao}</span>
            <span className="flex items-center gap-4 text-xs" style={{ color: TINTA }}>
              <span className="flex items-center gap-1.5"><Marcador forma="circulo" cor={COR_ANTES} /> {tp.antes}</span>
              <span className="flex items-center gap-1.5"><Marcador forma="quadrado" cor={COR_DEPOIS} /> {tp.depois}</span>
            </span>
          </figcaption>
          {dor.length === 0 ? (
            <p className="text-sm text-slate-500">{tp.semDor}</p>
          ) : (
            <>
              <div className="h-60 w-full" role="img" aria-label={tp.graficoDor}>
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
                <caption className="sr-only">{tp.tabelaDor}</caption>
                <thead className="text-left text-xs text-slate-500">
                  <tr><th className="py-2 pr-4 font-medium">{tp.data}</th><th className="py-2 pr-4 text-right font-medium">{tp.antes}</th><th className="py-2 text-right font-medium">{tp.depois}</th></tr>
                </thead>
                <tbody>
                  {dor.slice().reverse().map((p) => (
                    <tr key={p.id} className="border-t border-slate-100">
                      <td className="py-2 pr-4">{formatarData(p.data)}</td>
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
  )
}

/** Carga somada por semana (gráfico de barras + tabela). */
export function CartaoCargaSemanal({ sessoes }: { sessoes: SessaoAgenda[] }) {
  const tp = useT().pacientes
  const carga = cargaPorSemana(sessoes.filter(sessaoRealizada))
  return (
      <Cartao>
        <figure>
          <figcaption className="mb-1 font-medium">{tp.cargaSemanal}</figcaption>
          <p className="mb-3 text-xs text-slate-500">{tp.cargaExplicacao}</p>
          {carga.length === 0 ? (
            <p className="text-sm text-slate-500">{tp.semCarga}</p>
          ) : (
            <>
              <div className="h-60 w-full" role="img" aria-label={tp.graficoCarga}>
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
                <caption className="sr-only">{tp.tabelaCarga}</caption>
                <thead className="text-left text-xs text-slate-500">
                  <tr><th className="py-2 pr-4 font-medium">{tp.semanaDeCol}</th><th className="py-2 pr-4 text-right font-medium">{tp.sessoes}</th><th className="py-2 text-right font-medium">{tp.carga}</th></tr>
                </thead>
                <tbody>
                  {carga.slice().reverse().map((c) => (
                    <tr key={c.semana} className="border-t border-slate-100">
                      <td className="py-2 pr-4">{tp.intervalo(formatarData(c.semana), formatarData(adicionarDias(c.semana, 6)))}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">{c.sessoes}</td>
                      <td className="py-2 text-right tabular-nums">{num(c.carga)} {tp.ua}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </figure>
      </Cartao>
  )
}

function rotuloBarraUltima(total: number) {
  return function R({ x, y, width, value, index }: { x?: number | string; y?: number | string; width?: number | string; value?: unknown; index?: number }) {
    if (index !== total - 1 || value == null) return null
    return <text x={Number(x) + Number(width) / 2} y={Number(y) - 6} textAnchor="middle" fontSize={12} fill="#191919" fontWeight={600}>{num(Number(value))}</text>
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
  const { clinica, membro } = useClinica()
  const { paciente } = usePaciente()
  const usuario = useUsuario()
  const tt = useT()
  const tp = tt.pacientes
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
      setMensagem({ tipo: 'erro', texto: tp.faseInvalida(invalida + 1) })
      return
    }
    setSalvando(true)
    try {
      const final = { ...p, fases: [...p.fases].sort((a, b) => a.inicio.localeCompare(b.inicio)) }
      await salvarPlanejamento(clinica.id, paciente.id, usuario.uid, final)
      setP(final)
      setBase(final)
      setMensagem({ tipo: 'sucesso', texto: tp.planejamentoSalvo })
    } catch {
      setMensagem({ tipo: 'erro', texto: tp.erroSalvar })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-6">
      <div className="flex justify-end">
        <BotaoPdf
          rotulo={tt.pdf.exportarPlanejamento}
          gerar={async () => {
            const { baixarPlanejamento } = await import('../../pdf/relatorioSessoes')
            await baixarPlanejamento({ clinica, pacienteNome: paciente.nome, planejamento: p, responsavel: { nome: membro.nome, registro: membro.registro } })
          }}
        />
      </div>
      {faseAtual && (
        <Alerta tipo="info">
          {tp.faseAtual} <strong>{faseAtual.nome}</strong> ({tp.intervalo(formatarData(faseAtual.inicio), formatarData(faseAtual.fim))})
        </Alerta>
      )}
      <Cartao>
        <h2 className="mb-3 font-semibold">{tp.metas}</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <AreaTexto rotulo={tp.curto} rows={4} value={p.metaCurto} onChange={(e) => set({ metaCurto: e.target.value })} maxLength={5000} />
          <AreaTexto rotulo={tp.medio} rows={4} value={p.metaMedio} onChange={(e) => set({ metaMedio: e.target.value })} maxLength={5000} />
          <AreaTexto rotulo={tp.longo} rows={4} value={p.metaLongo} onChange={(e) => set({ metaLongo: e.target.value })} maxLength={5000} />
        </div>
      </Cartao>

      <Cartao>
        <h2 className="font-semibold">{tp.fases}</h2>
        <p className="mb-3 text-sm text-slate-500">{tp.fasesNota}</p>
        {p.fases.length === 0 && <p className="mb-3 rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{tp.semFases}</p>}
        <ol className="space-y-3">
          {p.fases.map((f, i) => (
            <li key={f.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-end gap-2">
                <Campo rotulo={tp.fase(i + 1)} value={f.nome} onChange={(e) => setFase(i, { nome: e.target.value })} placeholder={tp.exFase} maxLength={120} className="min-w-0 flex-1" />
                <button type="button" onClick={() => set({ fases: p.fases.filter((_, j) => j !== i) })} aria-label={tp.removerFase(i + 1)} className="mb-0.5 rounded-lg p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <Campo rotulo={tp.inicio} type="date" value={f.inicio} onChange={(e) => setFase(i, { inicio: e.target.value })} />
                <Campo rotulo={tp.fim} type="date" value={f.fim} onChange={(e) => setFase(i, { fim: e.target.value })} erro={f.fim && f.inicio && f.fim < f.inicio ? tp.fimAntes : undefined} />
              </div>
              <AreaTexto rotulo={tp.objetivos} rows={2} value={f.objetivos} onChange={(e) => setFase(i, { objetivos: e.target.value })} maxLength={3000} className="mt-2" />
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
          <Plus className="size-4" aria-hidden /> {tp.adicionarFase}
        </Botao>
      </Cartao>

      <div className="sticky bottom-2 z-[5] flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
        {mensagem ? (
          <span role="status" className={mensagem.tipo === 'erro' ? 'text-sm text-red-700' : 'text-sm text-emerald-700'}>{mensagem.texto}</span>
        ) : (
          alterado && <span className="text-sm text-amber-700">{tp.naoSalvas}</span>
        )}
        <Botao type="submit" carregando={salvando} disabled={!alterado}>{tp.salvarPlanejamento}</Botao>
      </div>
    </form>
  )
}
