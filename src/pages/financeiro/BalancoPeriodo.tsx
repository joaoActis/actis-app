// Financeiro por trimestre, semestre ou ano: soma dos meses do período.
import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { useSessoesPeriodo } from '../../agenda/hooks'
import { useClinica } from '../../clinica/ClinicaProvider'
import type { Membro } from '../../clinica/tipos'
import { BotaoPdf } from '../../components/BotaoPdf'
import { Alerta, Botao, Carregando } from '../../components/form'
import { Cartao, Indicador, TituloPagina } from '../../components/ui'
import {
  chavePeriodo,
  deslocarPeriodo,
  gerarBalancoPeriodo,
  lerChavePeriodo,
  mesesDoPeriodo,
  periodoDoMes,
  TIPOS_PERIODO,
  type MesDoBalanco,
  type Periodo,
  type TipoPeriodo,
} from '../../domain/financeiro/balancoPeriodo'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { proximoMes } from '../../domain/financeiro/fechamento'
import { gerarRelatorioMensal, resultadoDe } from '../../domain/financeiro/relatorioMensal'
import { paraPacote, paraPagamento, paraPagamentoComissao, paraSessao, useDespesasFixas, usePagamentosComissao, useSessoesQueGeramComissao, useTodosPacotes, useTodosPagamentos } from '../../financeiro/hooks'
import { caminhoDespesas, caminhoFechamentos, type DespesaDoc, type FechamentoDoc } from '../../financeiro/servicoFinanceiro'
import { localeAtual, t as textos, useT } from '../../i18n'
import { formatarMesAno, hoje } from '../../lib/datas'
import { CartaoResultado } from './Comissoes'
import { CartaoExtrato } from './Extrato'
import { useColecao, useConsulta } from '../../lib/useFirestore'

const AZUL = '#257de0'
const LARANJA = '#e0620f'
const GRAFITE = '#4b5563'
const TINTA = '#666666'
const GRADE = '#ececec'

/** Mês abreviado para o eixo do gráfico ("out.", "Oct"). */
function mesCurto(mes: string) {
  const [a, m] = mes.split('-').map(Number)
  return new Intl.DateTimeFormat(localeAtual(), { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, 1)))
}
const comMaiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const reaisCompacto = (v: number) => new Intl.NumberFormat(localeAtual(), { notation: 'compact', maximumFractionDigits: 1 }).format(v)

/** Lê da URL qual visão do financeiro está aberta (mês é o padrão). */
export function useVisaoFinanceiro(): TipoPeriodo {
  const [params] = useSearchParams()
  const v = params.get('visao') as TipoPeriodo | null
  return v && TIPOS_PERIODO.includes(v) ? v : 'mes'
}

/** Botões Mês · Trimestre · Semestre · Ano. `mesReferencia` decide qual período abrir ao trocar. */
export function SeletorVisao({ atual, mesReferencia }: { atual: TipoPeriodo; mesReferencia: string }) {
  const b = useT().balanco
  const [, setParams] = useSearchParams()
  function escolher(tipo: TipoPeriodo) {
    if (tipo === atual) return
    if (tipo === 'mes') setParams(mesReferencia === hoje().slice(0, 7) ? {} : { mes: mesReferencia }, { replace: true })
    else setParams({ visao: tipo, periodo: chavePeriodo(periodoDoMes(tipo, mesReferencia)) }, { replace: true })
  }
  return (
    <div role="group" aria-label={b.escolherVisao} className="mb-4 inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
      {TIPOS_PERIODO.map((tipo) => (
        <button
          key={tipo}
          type="button"
          aria-pressed={tipo === atual}
          onClick={() => escolher(tipo)}
          className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', tipo === atual ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100')}
        >
          {b.visoes[tipo]}
        </button>
      ))}
    </div>
  )
}

export function BalancoPeriodo({ tipo }: { tipo: Exclude<TipoPeriodo, 'mes'> }) {
  const { clinica } = useClinica()
  const t = useT()
  const f = t.financeiro
  const b = t.balanco
  const [params, setParams] = useSearchParams()
  const mesAtual = hoje().slice(0, 7)
  const periodoAtual = periodoDoMes(tipo, mesAtual)
  const periodo: Periodo = lerChavePeriodo(tipo, params.get('periodo')) ?? periodoAtual
  const ehAtual = chavePeriodo(periodo) === chavePeriodo(periodoAtual)
  const irPara = (p: Periodo) => setParams({ visao: tipo, periodo: chavePeriodo(p) }, { replace: true })

  const meses = mesesDoPeriodo(periodo)
  const ini = `${meses[0]}-01`
  const fim = `${proximoMes(meses[meses.length - 1])}-01`
  const { dados: pacotes, carregando: c1 } = useTodosPacotes(clinica.id)
  const { dados: pagamentos, carregando: c2 } = useTodosPagamentos(clinica.id)
  const { dados: despesas, carregando: c3 } = useConsulta<DespesaDoc>(caminhoDespesas(clinica.id), [['data', '>=', ini], ['data', '<', fim]], 'data')
  const { dados: sessoes, carregando: c4 } = useSessoesPeriodo(clinica.id, ini, fim)
  const { dados: fechamentos, carregando: c5 } = useColecao<FechamentoDoc>(caminhoFechamentos(clinica.id), 'mes')
  const { dados: fixas, carregando: c6 } = useDespesasFixas(clinica.id)
  const { dados: pagComissao, carregando: c7 } = usePagamentosComissao(clinica.id)
  const { dados: consumidas, carregando: c8 } = useSessoesQueGeramComissao(clinica.id)
  const { dados: membros } = useColecao<Membro & { id: string }>(`clinicas/${clinica.id}/membros`, 'nome')
  const carregando = c1 || c2 || c3 || c4 || c5 || c6 || c7 || c8

  const dados = { pacotes: pacotes.map(paraPacote), pagamentos: pagamentos.map(paraPagamento), despesas, despesasFixas: fixas, sessoes: sessoes.map(paraSessao), pagamentosComissao: pagComissao.map(paraPagamentoComissao), sessoesConsumidas: consumidas.map(paraSessao) }
  const balanco = gerarBalancoPeriodo(periodo, mesAtual, (mes) => {
    const fech = fechamentos.find((x) => x.id === mes)
    return fech?.resumo ? { rel: fech.resumo, fechado: true } : { rel: gerarRelatorioMensal(mes, dados), fechado: false }
  })
  const tot = balanco.total
  const nomeFisio = (uid: string) => membros.find((m) => m.id === uid)?.nome ?? t.comum.fisio
  const nomeCategoria = (c: string) => t.comum.categoriasDespesa[c] ?? c
  const titulo = b.nomePeriodo(tipo, periodo.ano, periodo.n)
  const temFuturo = balanco.meses.some((m) => !m.rel)

  return (
    <>
      <TituloPagina titulo={t.comum.nav.financeiro} descricao={b.descricao} />
      <SeletorVisao atual={tipo} mesReferencia={ehAtual ? mesAtual : meses[0]} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex">
          <button type="button" onClick={() => irPara(deslocarPeriodo(periodo, -1))} aria-label={b.anterior} className="rounded-l-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => irPara(deslocarPeriodo(periodo, 1))} aria-label={b.proximo} className="-ml-px rounded-r-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <h2 className="text-lg font-semibold" aria-live="polite">{titulo}</h2>
        {!ehAtual && <Botao variante="texto" onClick={() => irPara(periodoAtual)}>{b.atual}</Botao>}
        {!carregando && balanco.mesesContados > 0 && (
          <BotaoPdf
            className="ml-auto"
            gerar={async () => {
              const { baixarBalancoPeriodo } = await import('../../pdf/balancoPeriodo')
              await baixarBalancoPeriodo({ clinica, titulo, chave: chavePeriodo(periodo), balanco, nomeFisio })
            }}
          />
        )}
      </div>

      <p className="mb-4 text-sm text-slate-600">
        {b.situacao(balanco.mesesContados, balanco.mesesFechados)}
        {temFuturo && balanco.mesesContados > 0 && ` · ${b.futurosFora}`}
      </p>

      {carregando ? (
        <Carregando />
      ) : (
        <>
          {tot.avulsasSemValor > 0 && balanco.mesesFechados < balanco.mesesContados && (
            <div className="mb-4">
              <Alerta tipo="info">{f.avulsasSemValor(tot.avulsasSemValor)}</Alerta>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Indicador rotulo={f.realizado} valor={formatarReais(tot.realizadoCentavos)} detalhe={b.realizadoDetalhe(tot.sessoesRealizadas, tot.faltasCobradas)} destaque />
            <Indicador rotulo={b.vendidoRotulo} valor={formatarReais(tot.vendidoCentavos)} detalhe={f.vendidoDetalhe} />
            <Indicador rotulo={f.aReceber} valor={formatarReais(tot.aReceberCentavos)} detalhe={b.aReceberDetalhe} />
            <Indicador rotulo={f.recebido} valor={formatarReais(tot.recebidoCentavos)} detalhe={b.recebidoDetalhe} />
            <Indicador rotulo={f.despesas} valor={formatarReais(tot.despesasCentavos)} detalhe={f.despesasDetalhe(formatarReais(tot.despesasFixasCentavos), formatarReais(tot.despesasVariaveisCentavos))} />
            <Indicador rotulo={f.saldoCaixa} valor={formatarReais(tot.saldoCaixaCentavos)} detalhe={f.saldoCaixaDetalhe} />
          </div>
          <CartaoResultado realizado={tot.realizadoCentavos} comissoes={tot.comissoesCentavos} despesas={tot.despesasCentavos} resultado={resultadoDe(tot)} periodo />

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <GraficoMeses meses={balanco.meses} />
            <TabelaMeses meses={balanco.meses} total={tot} />
            <CartaoExtrato key={ini} pagamentos={pagamentos.filter((p) => p.data >= ini && p.data < fim)} sessoes={sessoes} pacotes={pacotes} />

            <Cartao>
              <h2 className="font-semibold">{b.comissoes}</h2>
              {tot.porFisio.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">{b.semComissoes}</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{f.colFisio}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colSessoes}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colFaltas}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colFaturado}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colComissao}</th>
                        <th className="py-2 text-right font-medium">{t.comissoes.colPagaPeriodo}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tot.porFisio.map((p) => (
                        <tr key={p.fisioId} className="border-t border-slate-100">
                          <td className="py-2 pr-3">{nomeFisio(p.fisioId)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{p.sessoesRealizadas}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{p.faltasCobradas}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{formatarReais(p.faturamentoCentavos)}</td>
                          <td className="py-2 pr-3 text-right font-medium tabular-nums">{formatarReais(p.comissaoCentavos)}</td>
                          <td className="py-2 text-right tabular-nums">{formatarReais(p.comissaoPagaCentavos ?? 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Cartao>

            <Cartao>
              <h2 className="font-semibold">{b.despesasCategoria}</h2>
              {tot.despesasPorCategoria.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">{b.semDespesas}</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {tot.despesasPorCategoria.map((c) => {
                    const pct = tot.despesasCentavos ? Math.round((c.valorCentavos / tot.despesasCentavos) * 100) : 0
                    return (
                      <li key={c.categoria}>
                        <div className="flex justify-between gap-2">
                          <span>{nomeCategoria(c.categoria)}</span>
                          <span className="tabular-nums">
                            {formatarReais(c.valorCentavos)} <span className="text-slate-500">· {pct}%</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-slate-100" aria-hidden>
                          <div className="h-1.5 rounded-full bg-slate-400" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Cartao>
          </div>
        </>
      )}
    </>
  )
}

interface LinhaGrafico {
  mes: string
  rotulo: string
  recebido: number | null
  despesas: number | null
  saldo: number | null
}

function DicaMes({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as LinhaGrafico
  const b = textos().balanco
  const r$ = (v: number | null) => (v == null ? '—' : formatarReais(Math.round(v * 100)))
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium">{comMaiuscula(formatarMesAno(d.mes))}</div>
      {d.recebido == null ? (
        <div>{b.futuro}</div>
      ) : (
        ([[AZUL, b.recebido, d.recebido], [LARANJA, b.despesas, d.despesas], [GRAFITE, b.saldo, d.saldo]] as const).map(([cor, rotulo, v]) => (
          <div key={rotulo} className="flex items-center gap-2">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: cor }} aria-hidden />
            <span>{rotulo}:</span>
            <strong className="tabular-nums">{r$(v)}</strong>
          </div>
        ))
      )}
    </div>
  )
}

function Legenda({ cor, linha, children }: { cor: string; linha?: boolean; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <svg width="18" height="10" aria-hidden>
        {linha ? <line x1="0" y1="5" x2="18" y2="5" stroke={cor} strokeWidth="2" /> : <rect x="5" y="0" width="8" height="10" rx="1.5" fill={cor} />}
      </svg>
      {children}
    </span>
  )
}

function GraficoMeses({ meses }: { meses: MesDoBalanco[] }) {
  const b = useT().balanco
  const linhas: LinhaGrafico[] = meses.map(({ mes, rel }) => ({
    mes,
    rotulo: mesCurto(mes),
    recebido: rel ? rel.recebidoCentavos / 100 : null,
    despesas: rel ? rel.despesasCentavos / 100 : null,
    saldo: rel ? rel.saldoCaixaCentavos / 100 : null,
  }))
  return (
    <Cartao className="lg:col-span-2">
      <h2 className="font-semibold">{b.grafico}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{b.graficoDesc}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        <Legenda cor={AZUL}>{b.recebido}</Legenda>
        <Legenda cor={LARANJA}>{b.despesas}</Legenda>
        <Legenda cor={GRAFITE} linha>{b.saldo}</Legenda>
      </div>
      <div className="mt-2 h-72 w-full" role="img" aria-label={b.grafico}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={linhas} margin={{ top: 10, right: 8, bottom: 4, left: 0 }} barGap={2} barCategoryGap="25%">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: TINTA }} axisLine={{ stroke: GRADE }} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: TINTA }} axisLine={false} tickLine={false} width={48} tickFormatter={reaisCompacto} />
            <ReferenceLine y={0} stroke="#9ca3af" />
            <Tooltip content={(p) => <DicaMes {...(p as TooltipContentProps<number, string>)} />} cursor={{ fill: '#f4f4f4' }} />
            <Bar dataKey="recebido" fill={AZUL} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="despesas" fill={LARANJA} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            <Line dataKey="saldo" stroke={GRAFITE} strokeWidth={2} dot={{ r: 4, fill: GRAFITE, stroke: '#fff', strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Cartao>
  )
}

function TabelaMeses({ meses, total }: { meses: MesDoBalanco[]; total: ReturnType<typeof gerarBalancoPeriodo>['total'] }) {
  const t = useT()
  const b = t.balanco
  const r$ = formatarReais
  return (
    <Cartao className="lg:col-span-2">
      <h2 className="font-semibold">{b.mesAMes}</h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="py-2 pr-3 font-medium">{b.colMes}</th>
              <th className="py-2 pr-3 text-right font-medium">{b.realizado}</th>
              <th className="py-2 pr-3 text-right font-medium">{b.vendido}</th>
              <th className="py-2 pr-3 text-right font-medium">{b.recebido}</th>
              <th className="py-2 pr-3 text-right font-medium">{b.despesas}</th>
              <th className="py-2 pr-3 text-right font-medium">{b.saldo}</th>
              <th className="py-2 text-right font-medium">{t.comissoes.colResultado}</th>
            </tr>
          </thead>
          <tbody>
            {meses.map(({ mes, rel, fechado }) => (
              <tr key={mes} className={clsx('border-t border-slate-100', !rel && 'text-slate-400')}>
                <td className="py-2 pr-3 whitespace-nowrap">
                  <Link to={`/financeiro?mes=${mes}`} className="hover:underline" aria-label={b.abrirMes(formatarMesAno(mes))}>
                    {comMaiuscula(formatarMesAno(mes))}
                  </Link>
                  {fechado && <Lock className="ml-1 inline size-3 text-slate-400" aria-label={b.fechado} />}
                </td>
                {rel ? (
                  <>
                    <td className="py-2 pr-3 text-right tabular-nums">{r$(rel.realizadoCentavos)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r$(rel.vendidoCentavos)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r$(rel.recebidoCentavos)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{r$(rel.despesasCentavos)}</td>
                    <td className={clsx('py-2 pr-3 text-right tabular-nums', rel.saldoCaixaCentavos < 0 && 'text-red-700')}>{r$(rel.saldoCaixaCentavos)}</td>
                    <td className={clsx('py-2 text-right font-medium tabular-nums', resultadoDe(rel) < 0 && 'text-red-700')}>{r$(resultadoDe(rel))}</td>
                  </>
                ) : (
                  <td colSpan={6} className="py-2 text-right text-xs">{b.futuro}</td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 font-semibold">
              <td className="py-2 pr-3">{b.total}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{r$(total.realizadoCentavos)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{r$(total.vendidoCentavos)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{r$(total.recebidoCentavos)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{r$(total.despesasCentavos)}</td>
              <td className={clsx('py-2 pr-3 text-right tabular-nums', total.saldoCaixaCentavos < 0 && 'text-red-700')}>{r$(total.saldoCaixaCentavos)}</td>
              <td className={clsx('py-2 text-right tabular-nums', resultadoDe(total) < 0 && 'text-red-700')}>{r$(resultadoDe(total))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Cartao>
  )
}
