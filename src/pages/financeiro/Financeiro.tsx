import { AlertTriangle, ChevronLeft, ChevronRight, CircleStop, Lock, Pencil, Plus, Trash2, Unlock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPeriodo } from '../../agenda/hooks'
import { useClinica } from '../../clinica/ClinicaProvider'
import type { Membro } from '../../clinica/tipos'
import { BotaoPdf } from '../../components/BotaoPdf'
import { Alerta, Botao, Campo, Carregando, EntradaDinheiro, Modal, Selecao } from '../../components/form'
import { Cartao, Indicador, TituloPagina } from '../../components/ui'
import { adicionarMeses } from '../../domain/agenda/datas'
import { fixaAtivaNoMes } from '../../domain/financeiro/despesasFixas'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { dataDeFechamento, proximoMes } from '../../domain/financeiro/fechamento'
import { gerarRelatorioMensal, type RelatorioMensal } from '../../domain/financeiro/relatorioMensal'
import { mesDe } from '../../domain/financeiro/sessoes'
import { CATEGORIAS_DESPESA } from '../../domain/financeiro/tipos'
import { paraPacote, paraPagamento, paraSessao, useDespesasFixas, useTodosPacotes, useTodosPagamentos } from '../../financeiro/hooks'
import {
  alterarDespesaFixa,
  caminhoDespesas,
  caminhoFechamentos,
  criarDespesaFixa,
  encerrarDespesaFixa,
  excluirDespesa,
  fecharMes,
  reabrirMes,
  salvarDespesa,
  type DespesaDoc,
  type DespesaFixaDoc,
  type FechamentoDoc,
} from '../../financeiro/servicoFinanceiro'
import { BalancoPeriodo, SeletorVisao, useVisaoFinanceiro } from './BalancoPeriodo'
import { localeAtual, t as textos, useT } from '../../i18n'
import { formatarData, formatarMesAno, hoje } from '../../lib/datas'
import { useColecao, useConsulta, useDocumento } from '../../lib/useFirestore'

/** Nome exibido de uma categoria gravada (em português no banco). */
const nomeCategoria = (c: string) => textos().comum.categoriasDespesa[c] ?? c
const opcoesCategoria = () => CATEGORIAS_DESPESA.map((c) => ({ valor: c, rotulo: nomeCategoria(c) }))

export function Financeiro() {
  const { membro } = useClinica()
  const t = useT()
  if (membro.papel !== 'dono') {
    return (
      <>
        <TituloPagina titulo={t.comum.nav.financeiro} />
        <Alerta tipo="info">{t.financeiro.soDonoClinica}</Alerta>
      </>
    )
  }
  return <ConteudoFinanceiro />
}

function ConteudoFinanceiro() {
  const visao = useVisaoFinanceiro()
  return visao === 'mes' ? <FinanceiroDono /> : <BalancoPeriodo key={visao} tipo={visao} />
}

function FinanceiroDono() {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const t = useT()
  const f = t.financeiro
  const [params, setParams] = useSearchParams()
  const mes = params.get('mes') || hoje().slice(0, 7)
  const ini = `${mes}-01`
  const fim = `${proximoMes(mes)}-01`
  const irPara = (m: string) => setParams(m === hoje().slice(0, 7) ? {} : { mes: m }, { replace: true })

  const { dados: pacotes, carregando: c1 } = useTodosPacotes(clinica.id)
  const { dados: pagamentos, carregando: c2 } = useTodosPagamentos(clinica.id)
  const { dados: despesas, carregando: c3 } = useConsulta<DespesaDoc>(caminhoDespesas(clinica.id), [['data', '>=', ini], ['data', '<', fim]], 'data', 'desc')
  const { dados: sessoes, carregando: c4 } = useSessoesPeriodo(clinica.id, ini, fim)
  const { dados: membros } = useColecao<Membro & { id: string }>(`clinicas/${clinica.id}/membros`, 'nome')
  const { dados: fechamento, carregando: c5 } = useDocumento<FechamentoDoc>(`${caminhoFechamentos(clinica.id)}/${mes}`)
  const { dados: fixas, carregando: c6 } = useDespesasFixas(clinica.id)
  const [despesaEditada, setDespesaEditada] = useState<DespesaDoc | 'nova' | null>(null)
  const [fixaEditada, setFixaEditada] = useState<{ fixa: DespesaFixaDoc; modo: 'editar' | 'encerrar' } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const carregando = c1 || c2 || c3 || c4 || c5 || c6
  const aoVivo = gerarRelatorioMensal(mes, {
    pacotes: pacotes.map(paraPacote),
    pagamentos: pagamentos.map(paraPagamento),
    despesas,
    despesasFixas: fixas,
    sessoes: sessoes.map(paraSessao),
  })
  const rel: RelatorioMensal = fechamento?.resumo ?? aoVivo
  const fechado = !!fechamento
  const fixasDoMes = fixas.filter((x) => fixaAtivaNoMes(x, mes)).sort((a, b) => a.diaVencimento - b.diaVencimento)
  // Fechamentos antigos não separavam fixas/variáveis: nesse caso tudo conta como variável.
  const totalFixas = rel.despesasFixasCentavos ?? 0
  const totalVariaveis = rel.despesasVariaveisCentavos ?? rel.despesasCentavos - totalFixas
  const dataFech = dataDeFechamento(mes, clinica.diaFechamento)
  const mesPassado = mes < hoje().slice(0, 7)
  const nomeFisio = (uid: string) => membros.find((m) => m.id === uid)?.nome ?? t.comum.fisio
  const recebidosMes = pagamentos.filter((p) => mesDe(p.data) === mes)
  const vendidosMes = pacotes.filter((p) => mesDe(p.dataVenda) === mes)

  async function fechar() {
    if (!window.confirm(f.confirmarFechar(formatarMesAno(mes)))) return
    setOcupado(true)
    setErro('')
    try {
      await fecharMes(clinica.id, usuario.uid, aoVivo, false)
    } catch {
      setErro(f.erroFechar)
    } finally {
      setOcupado(false)
    }
  }

  async function reabrir() {
    if (!window.confirm(f.confirmarReabrir(formatarMesAno(mes)))) return
    setOcupado(true)
    try {
      await reabrirMes(clinica.id, mes)
    } catch {
      setErro(f.erroReabrir)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <>
      <TituloPagina titulo={t.comum.nav.financeiro} descricao={f.descricaoPagina} />
      <SeletorVisao atual="mes" mesReferencia={mes} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex">
          <button type="button" onClick={() => irPara(adicionarMeses(mes, -1))} aria-label={f.mesAnterior} className="rounded-l-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => irPara(adicionarMeses(mes, 1))} aria-label={f.proximoMes} className="-ml-px rounded-r-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <h2 className="text-lg font-semibold first-letter:uppercase" aria-live="polite">{formatarMesAno(mes)}</h2>
        {mes !== hoje().slice(0, 7) && <Botao variante="texto" onClick={() => irPara(hoje().slice(0, 7))}>{f.mesAtual}</Botao>}
        {!carregando && (
          <BotaoPdf
            className="ml-auto"
            gerar={async () => {
              const { baixarRelatorioFinanceiro } = await import('../../pdf/relatorioFinanceiro')
              await baixarRelatorioFinanceiro({
                clinica,
                rel,
                nomeFisio,
                fechado,
                fechadoEm: fechamento?.fechadoEm ? fechamento.fechadoEm.toDate().toLocaleDateString(localeAtual()) : null,
                detalhes: { fixas, variaveis: despesas, pacotes: vendidosMes, pagamentos: recebidosMes },
              })
            }}
          />
        )}
      </div>

      {fechado ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-700">
          <Lock className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">{f.mesFechado(fechamento.fechadoEm ? fechamento.fechadoEm.toDate().toLocaleDateString(localeAtual()) : '', fechamento.automatico)}</span>
          <Botao variante="secundario" onClick={reabrir} carregando={ocupado} className="px-3 py-1.5">
            <Unlock className="size-4" aria-hidden /> {f.reabrir}
          </Botao>
        </div>
      ) : (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <span className="flex-1">{f.seraFechado(formatarData(dataFech), clinica.diaFechamento)}</span>
          {mesPassado && (
            <Botao variante="secundario" onClick={fechar} carregando={ocupado} className="px-3 py-1.5">
              <Lock className="size-4" aria-hidden /> {f.fecharAgora}
            </Botao>
          )}
        </div>
      )}
      {erro && <div className="mb-4"><Alerta>{erro}</Alerta></div>}

      {carregando ? (
        <Carregando />
      ) : (
        <>
          {!fechado && rel.avulsasSemValor > 0 && (
            <div className="mb-4">
              <Alerta tipo="info">
                <AlertTriangle className="mr-1 inline size-4 align-text-bottom" aria-hidden />
                {f.avulsasSemValor(rel.avulsasSemValor)}
              </Alerta>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Indicador rotulo={f.realizado} valor={formatarReais(rel.realizadoCentavos)} detalhe={f.realizadoDetalhe(rel.sessoesRealizadas, rel.faltasCobradas)} destaque />
            <Indicador rotulo={f.vendido} valor={formatarReais(rel.vendidoCentavos)} detalhe={f.vendidoDetalhe} />
            <Indicador rotulo={f.aReceber} valor={formatarReais(rel.aReceberCentavos)} detalhe={f.aReceberDetalhe} />
            <Indicador rotulo={f.recebido} valor={formatarReais(rel.recebidoCentavos)} detalhe={f.recebidoDetalhe} />
            <Indicador rotulo={f.despesas} valor={formatarReais(rel.despesasCentavos)} detalhe={f.despesasDetalhe(formatarReais(totalFixas), formatarReais(totalVariaveis))} />
            <Indicador rotulo={f.saldoCaixa} valor={formatarReais(rel.saldoCaixaCentavos)} detalhe={f.saldoCaixaDetalhe} />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Cartao>
              <h2 className="font-semibold">{f.comissoes}</h2>
              {rel.porFisio.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">{f.semComissoes}</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{f.colFisio}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colSessoes}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colFaltas}</th>
                        <th className="py-2 pr-3 text-right font-medium">{f.colFaturado}</th>
                        <th className="py-2 text-right font-medium">{f.colComissao}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rel.porFisio.map((p) => (
                        <tr key={p.fisioId} className="border-t border-slate-100">
                          <td className="py-2 pr-3">{nomeFisio(p.fisioId)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{p.sessoesRealizadas}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{p.faltasCobradas}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{formatarReais(p.faturamentoCentavos)}</td>
                          <td className="py-2 text-right font-medium tabular-nums">{formatarReais(p.comissaoCentavos)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500">
                {f.comissaoNota} <Link to="/configuracoes" className="underline">{t.comum.nav.ajustes}</Link> {f.comissaoNota2}
              </p>
            </Cartao>

            <Cartao className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{f.despesas}</h2>
                  <p className="text-xs text-slate-500">{f.totalMes(formatarReais(rel.despesasCentavos))}</p>
                </div>
                {!fechado && (
                  <Botao variante="secundario" onClick={() => setDespesaEditada('nova')} className="px-3 py-1.5">
                    <Plus className="size-4" aria-hidden /> {f.novaDespesa}
                  </Botao>
                )}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-6 md:grid-cols-2">
                <section aria-labelledby="titulo-fixas">
                  <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-1">
                    <h3 id="titulo-fixas" className="text-sm font-semibold">{f.fixas} <span className="font-normal text-slate-500">· {f.todoMes}</span></h3>
                    <span className="text-sm tabular-nums text-slate-600">{formatarReais(totalFixas)}</span>
                  </div>
                  {fixasDoMes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">{f.semFixas}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {fixasDoMes.map((x) => (
                        <li key={x.id} className="flex items-center gap-2 py-2">
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{x.descricao}</div>
                            <div className="text-xs text-slate-500">
                              {f.vence(x.diaVencimento)} · {nomeCategoria(x.categoria)}
                              {x.fimMes &&
                                ` · ${
                                  fixas.some((o) => o.inicioMes === proximoMes(x.fimMes!) && o.descricao === x.descricao)
                                    ? f.novoValorAPartir(formatarMesAno(proximoMes(x.fimMes)))
                                    : f.ultimaVez(formatarMesAno(x.fimMes))
                                }`}
                            </div>
                          </div>
                          <span className="tabular-nums">{formatarReais(x.valorCentavos)}</span>
                          {!fechado && (
                            <>
                              <button type="button" aria-label={f.alterarFixa(x.descricao)} onClick={() => setFixaEditada({ fixa: x, modo: 'editar' })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                <Pencil className="size-4" />
                              </button>
                              <button type="button" aria-label={f.encerrarFixa(x.descricao)} onClick={() => setFixaEditada({ fixa: x, modo: 'encerrar' })} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700">
                                <CircleStop className="size-4" />
                              </button>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <section aria-labelledby="titulo-variaveis">
                  <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-1">
                    <h3 id="titulo-variaveis" className="text-sm font-semibold">{f.variaveis} <span className="font-normal text-slate-500">· {f.soEsteMes}</span></h3>
                    <span className="text-sm tabular-nums text-slate-600">{formatarReais(totalVariaveis)}</span>
                  </div>
                  {despesas.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">{f.semVariaveis}</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {despesas.map((d) => {
                        const nome = d.descricao || nomeCategoria(d.categoria)
                        return (
                          <li key={d.id} className="flex items-center gap-2 py-2">
                            <div className="min-w-0 flex-1">
                              <div className="truncate">{nome}</div>
                              <div className="text-xs text-slate-500">{formatarData(d.data)} · {nomeCategoria(d.categoria)}</div>
                            </div>
                            <span className="tabular-nums">{formatarReais(d.valorCentavos)}</span>
                            {!fechado && (
                              <>
                                <button type="button" aria-label={f.editarDespesaDe(nome)} onClick={() => setDespesaEditada(d)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                  <Pencil className="size-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={f.excluirDespesaDe(nome)}
                                  onClick={async () => {
                                    if (window.confirm(f.confirmarExcluirDespesa(nome, formatarReais(d.valorCentavos)))) await excluirDespesa(clinica.id, d.id).catch(() => setErro(t.comum.erroExcluir))
                                  }}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="size-4" />
                                </button>
                              </>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              </div>
              {fechado && <p className="mt-3 text-xs text-slate-500">{f.fechadoNota}</p>}
            </Cartao>

            {!fechado && (
              <>
                <Cartao>
                  <h2 className="font-semibold">{f.recebimentosMes}</h2>
                  {recebidosMes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">{f.semRecebimentos}</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100 text-sm">
                      {recebidosMes.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                          <Link to={`/pacientes/${p.pacienteId}/financeiro`} className="min-w-0 flex-1 hover:underline">
                            <div className="truncate">{p.pacienteNome}</div>
                            <div className="text-xs text-slate-500">{formatarData(p.data)} · {t.comum.formas[p.forma]}</div>
                          </Link>
                          <span className="tabular-nums">{formatarReais(p.valorCentavos)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Cartao>
                <Cartao>
                  <h2 className="font-semibold">{f.pacotesVendidosMes}</h2>
                  {vendidosMes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">{f.semPacotesVendidos}</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100 text-sm">
                      {vendidosMes.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                          <Link to={`/pacientes/${p.pacienteId}/financeiro`} className="min-w-0 flex-1 hover:underline">
                            <div className="truncate">{p.pacienteNome}</div>
                            <div className="text-xs text-slate-500">{formatarData(p.dataVenda)} · {p.descricao || f.nSessoes(p.qtdSessoes)}</div>
                          </Link>
                          <span className="tabular-nums">{formatarReais(p.valorTotalCentavos)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Cartao>
              </>
            )}
          </div>
        </>
      )}

      <ModalDespesa estado={despesaEditada} mes={mes} onFechar={() => setDespesaEditada(null)} />
      <ModalFixa estado={fixaEditada} mes={mes} onFechar={() => setFixaEditada(null)} />
    </>
  )
}

function ModalFixa({ estado, mes, onFechar }: { estado: { fixa: DespesaFixaDoc; modo: 'editar' | 'encerrar' } | null; mes: string; onFechar: () => void }) {
  const f = useT().financeiro
  return (
    <Modal aberto={!!estado} onFechar={onFechar} titulo={estado?.modo === 'encerrar' ? f.tituloEncerrarFixa : f.tituloAlterarFixa} largura="max-w-md">
      {estado?.modo === 'editar' && <FormFixa fixa={estado.fixa} mes={mes} onFechar={onFechar} />}
      {estado?.modo === 'encerrar' && <FormEncerrar fixa={estado.fixa} mes={mes} onFechar={onFechar} />}
    </Modal>
  )
}

function Rodape({ salvando, onFechar, rotulo }: { salvando: boolean; onFechar: () => void; rotulo?: string }) {
  const t = useT()
  return (
    <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
      <Botao variante="secundario" onClick={onFechar}>{t.comum.acoes.cancelar}</Botao>
      <Botao type="submit" carregando={salvando}>{rotulo ?? t.comum.acoes.salvar}</Botao>
    </div>
  )
}

function FormEncerrar({ fixa, mes, onFechar }: { fixa: DespesaFixaDoc; mes: string; onFechar: () => void }) {
  const { clinica } = useClinica()
  const f = useT().financeiro
  const [aPartirDe, setAPartirDe] = useState(mes)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (!aPartirDe) return setErro(f.escolhaMes)
    setSalvando(true)
    try {
      await encerrarDespesaFixa(clinica.id, fixa, aPartirDe)
      onFechar()
    } catch {
      setErro(f.erroEncerrar)
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <p className="text-sm text-slate-600">{f.encerrarExplicacao(fixa.descricao, formatarReais(fixa.valorCentavos))}</p>
      <Campo rotulo={f.pararAPartir} type="month" value={aPartirDe} min={fixa.inicioMes} onChange={(e) => setAPartirDe(e.target.value)} />
      {erro && <Alerta>{erro}</Alerta>}
      <Rodape salvando={salvando} onFechar={onFechar} rotulo={f.encerrar} />
    </form>
  )
}

function FormFixa({ fixa, mes, onFechar }: { fixa: DespesaFixaDoc; mes: string; onFechar: () => void }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const f = useT().financeiro
  const [descricao, setDescricao] = useState(fixa.descricao)
  const [categoria, setCategoria] = useState(fixa.categoria)
  const [valor, setValor] = useState<number | null>(fixa.valorCentavos)
  const [dia, setDia] = useState(String(fixa.diaVencimento))
  const [aPartirDe, setAPartirDe] = useState(mes < fixa.inicioMes ? fixa.inicioMes : mes)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const d = validarFixa(descricao, valor, dia)
    if (typeof d === 'string') return setErro(d)
    if (!aPartirDe) return setErro(f.escolhaAPartir)
    setSalvando(true)
    try {
      await alterarDespesaFixa(clinica.id, usuario.uid, fixa, { ...d, categoria }, aPartirDe)
      onFechar()
    } catch {
      setErro(f.erroMesFechado)
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <CamposFixa {...{ descricao, setDescricao, categoria, setCategoria, valor, setValor, dia, setDia }} />
      <Campo rotulo={f.valeAPartir} type="month" value={aPartirDe} min={fixa.inicioMes} onChange={(e) => setAPartirDe(e.target.value)} />
      <p className="text-xs text-slate-500">{f.reajusteNota}</p>
      {erro && <Alerta>{erro}</Alerta>}
      <Rodape salvando={salvando} onFechar={onFechar} />
    </form>
  )
}

function validarFixa(descricao: string, valor: number | null, dia: string) {
  const f = textos().financeiro
  if (!descricao.trim()) return f.informeDescricao
  if (valor == null || valor <= 0) return f.informeValor
  const n = Number(dia)
  if (!Number.isInteger(n) || n < 1 || n > 31) return f.diaInvalido
  return { descricao, valorCentavos: valor, diaVencimento: n }
}

interface PropsCamposFixa {
  descricao: string
  setDescricao: (v: string) => void
  categoria: string
  setCategoria: (v: string) => void
  valor: number | null
  setValor: (v: number | null) => void
  dia: string
  setDia: (v: string) => void
}

function CamposFixa({ descricao, setDescricao, categoria, setCategoria, valor, setValor, dia, setDia }: PropsCamposFixa) {
  const f = useT().financeiro
  return (
    <>
      <Campo rotulo={f.descricao} value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} placeholder={f.exAluguel} />
      <div className="grid grid-cols-2 gap-3">
        <EntradaDinheiro rotulo={f.valorMensal} centavos={valor} onChange={setValor} />
        <Campo rotulo={f.diaVencimento} type="number" inputMode="numeric" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
      </div>
      <Selecao rotulo={f.categoria} value={categoria} onChange={(e) => setCategoria(e.target.value)} opcoes={opcoesCategoria()} />
    </>
  )
}

function ModalDespesa({ estado, mes, onFechar }: { estado: DespesaDoc | 'nova' | null; mes: string; onFechar: () => void }) {
  const f = useT().financeiro
  return (
    <Modal aberto={!!estado} onFechar={onFechar} titulo={estado === 'nova' ? f.novaDespesa : f.editarDespesa} largura="max-w-md">
      {estado && <FormDespesa despesa={estado === 'nova' ? null : estado} mes={mes} onFechar={onFechar} />}
    </Modal>
  )
}

function FormDespesa({ despesa, mes, onFechar }: { despesa: DespesaDoc | null; mes: string; onFechar: () => void }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const f = useT().financeiro
  const padraoData = hoje().startsWith(mes) ? hoje() : `${mes}-01`
  const [data, setData] = useState(despesa?.data ?? padraoData)
  const [descricao, setDescricao] = useState(despesa?.descricao ?? '')
  const [categoria, setCategoria] = useState<string>(despesa?.categoria ?? CATEGORIAS_DESPESA[0])
  const [valor, setValor] = useState<number | null>(despesa?.valorCentavos ?? null)
  const [tipo, setTipo] = useState<'variavel' | 'fixa'>('variavel')
  const [dia, setDia] = useState('10')
  const [inicio, setInicio] = useState(mes)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (tipo === 'fixa') {
      const d = validarFixa(descricao, valor, dia)
      if (typeof d === 'string') return setErro(d)
      if (!inicio) return setErro(f.escolhaPrimeiroMes)
      setSalvando(true)
      try {
        await criarDespesaFixa(clinica.id, usuario.uid, { ...d, categoria }, inicio)
        onFechar()
      } catch {
        setErro(f.erroPrimeiroMesFechado)
        setSalvando(false)
      }
      return
    }
    if (valor == null || valor <= 0) return setErro(f.informeValor)
    if (!data) return setErro(f.informeData)
    setSalvando(true)
    try {
      await salvarDespesa(clinica.id, usuario.uid, { data, descricao, categoria, valorCentavos: valor }, despesa?.id)
      onFechar()
    } catch {
      setErro(f.erroDespesaFechada)
      setSalvando(false)
    }
  }

  const tipos = [
    ['variavel', f.variavel, f.variavelDica],
    ['fixa', f.fixaMensal, f.fixaDica],
  ] as const

  return (
    <form onSubmit={salvar} className="space-y-4">
      {!despesa && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">{f.tipo}</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {tipos.map(([v, rotulo, dica]) => (
              <label
                key={v}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${tipo === v ? 'border-brand bg-brand-soft text-brand-strong' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
              >
                <input type="radio" name="tipo-despesa" aria-label={`${rotulo} (${dica.toLowerCase()})`} value={v} checked={tipo === v} onChange={() => setTipo(v)} className="sr-only" />
                <span className="block font-medium">{rotulo}</span>
                <span className="block text-xs text-slate-500">{dica}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {tipo === 'fixa' ? (
        <>
          <CamposFixa {...{ descricao, setDescricao, categoria, setCategoria, valor, setValor, dia, setDia }} />
          <Campo rotulo={f.comecaEm} type="month" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          <p className="text-xs text-slate-500">{f.fixaNota}</p>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <EntradaDinheiro rotulo={f.valor} centavos={valor} onChange={setValor} />
            <Campo rotulo={f.data} type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
          <Selecao rotulo={f.categoria} value={categoria} onChange={(e) => setCategoria(e.target.value)} opcoes={opcoesCategoria()} />
          <Campo rotulo={f.descricaoOpcional} value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} placeholder={f.exManutencao} />
        </>
      )}
      {erro && <Alerta>{erro}</Alerta>}
      <Rodape salvando={salvando} onFechar={onFechar} />
    </form>
  )
}
