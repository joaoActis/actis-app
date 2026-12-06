import { AlertTriangle, ChevronLeft, ChevronRight, CircleStop, Lock, Pencil, Plus, Trash2, Unlock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPeriodo } from '../../agenda/hooks'
import { useClinica } from '../../clinica/ClinicaProvider'
import type { Membro } from '../../clinica/tipos'
import { Alerta, Botao, Campo, Carregando, EntradaDinheiro, Modal, Selecao } from '../../components/form'
import { Cartao, Indicador, TituloPagina } from '../../components/ui'
import { adicionarMeses, nomeMes } from '../../domain/agenda/datas'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { dataDeFechamento, proximoMes } from '../../domain/financeiro/fechamento'
import { gerarRelatorioMensal, type RelatorioMensal } from '../../domain/financeiro/relatorioMensal'
import { mesDe } from '../../domain/financeiro/sessoes'
import { CATEGORIAS_DESPESA, ROTULO_FORMA } from '../../domain/financeiro/tipos'
import { fixaAtivaNoMes } from '../../domain/financeiro/despesasFixas'
import { paraPacote, paraPagamento, paraSessao, useDespesasFixas, useTodosPacotes, useTodosPagamentos } from '../../financeiro/hooks'
import {
  alterarDespesaFixa,
  caminhoDespesas,
  caminhoFechamentos,
  criarDespesaFixa,
  encerrarDespesaFixa,
  excluirDespesa,
  type DespesaFixaDoc,
  fecharMes,
  reabrirMes,
  salvarDespesa,
  type DespesaDoc,
  type FechamentoDoc,
} from '../../financeiro/servicoFinanceiro'
import { dataBR, hoje } from '../../lib/datas'
import { useColecao, useConsulta, useDocumento } from '../../lib/useFirestore'

const tituloMes = (mes: string) => `${nomeMes(mes)} de ${mes.slice(0, 4)}`

export function Financeiro() {
  const { membro } = useClinica()
  if (membro.papel !== 'dono') {
    return (
      <>
        <TituloPagina titulo="Financeiro" />
        <Alerta tipo="info">O financeiro da clínica é visível apenas para a responsável/o responsável.</Alerta>
      </>
    )
  }
  return <FinanceiroDono />
}

function FinanceiroDono() {
  const { clinica } = useClinica()
  const usuario = useUsuario()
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
  const [despesaEditada, setDespesaEditada] = useState<DespesaDoc | 'nova' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const { dados: fixas, carregando: c6 } = useDespesasFixas(clinica.id)
  const [fixaEditada, setFixaEditada] = useState<{ fixa: DespesaFixaDoc; modo: 'editar' | 'encerrar' } | null>(null)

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
  const fixasDoMes = fixas.filter((f) => fixaAtivaNoMes(f, mes)).sort((a, b) => a.diaVencimento - b.diaVencimento)
  // Fechamentos antigos não separavam fixas/variáveis: nesse caso tudo conta como variável.
  const totalFixas = rel.despesasFixasCentavos ?? 0
  const totalVariaveis = rel.despesasVariaveisCentavos ?? rel.despesasCentavos - totalFixas
  const dataFech = dataDeFechamento(mes, clinica.diaFechamento)
  const mesPassado = mes < hoje().slice(0, 7)
  const nomeFisio = (uid: string) => membros.find((m) => m.id === uid)?.nome ?? 'Fisio'
  const recebidosMes = pagamentos.filter((p) => mesDe(p.data) === mes)
  const vendidosMes = pacotes.filter((p) => mesDe(p.dataVenda) === mes)

  async function fechar() {
    if (!window.confirm(`Fechar ${tituloMes(mes)}? Os valores ficam consolidados e as alterações financeiras do mês são travadas.`)) return
    setOcupado(true)
    setErro('')
    try {
      await fecharMes(clinica.id, usuario.uid, aoVivo, false)
    } catch {
      setErro('Não foi possível fechar o mês.')
    } finally {
      setOcupado(false)
    }
  }

  async function reabrir() {
    if (!window.confirm(`Reabrir ${tituloMes(mes)}? O relatório consolidado será descartado e o mês volta a aceitar alterações.`)) return
    setOcupado(true)
    try {
      await reabrirMes(clinica.id, mes)
    } catch {
      setErro('Não foi possível reabrir o mês.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <>
      <TituloPagina titulo="Financeiro" descricao="Faturamento por competência: cada sessão conta no mês em que aconteceu." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex">
          <button type="button" onClick={() => irPara(adicionarMeses(mes, -1))} aria-label="Mês anterior" className="rounded-l-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => irPara(adicionarMeses(mes, 1))} aria-label="Próximo mês" className="-ml-px rounded-r-lg border border-slate-300 bg-white p-2 hover:bg-slate-50">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <h2 className="text-lg font-semibold first-letter:uppercase" aria-live="polite">{tituloMes(mes)}</h2>
        {mes !== hoje().slice(0, 7) && <Botao variante="texto" onClick={() => irPara(hoje().slice(0, 7))}>Mês atual</Botao>}
      </div>

      {fechado ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-700">
          <Lock className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            Mês fechado{fechamento.fechadoEm ? ` em ${fechamento.fechadoEm.toDate().toLocaleDateString('pt-BR')}` : ''}
            {fechamento.automatico ? ' (automaticamente)' : ''}. Os valores abaixo são os consolidados.
          </span>
          <Botao variante="secundario" onClick={reabrir} carregando={ocupado} className="px-3 py-1.5">
            <Unlock className="size-4" aria-hidden /> Reabrir
          </Botao>
        </div>
      ) : (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <span className="flex-1">Este mês será fechado automaticamente em {dataBR(dataFech)} (dia de fechamento: {clinica.diaFechamento}).</span>
          {mesPassado && (
            <Botao variante="secundario" onClick={fechar} carregando={ocupado} className="px-3 py-1.5">
              <Lock className="size-4" aria-hidden /> Fechar agora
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
                {rel.avulsasSemValor} sessão(ões) realizada(s) neste mês sem pacote e sem valor. Vincule-as a um pacote na aba Financeiro do paciente.
              </Alerta>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Indicador rotulo="Faturamento realizado" valor={formatarReais(rel.realizadoCentavos)} detalhe={`${rel.sessoesRealizadas} sessões + ${rel.faltasCobradas} faltas cobradas`} destaque />
            <Indicador rotulo="Vendido no mês" valor={formatarReais(rel.vendidoCentavos)} detalhe="pacotes vendidos" />
            <Indicador rotulo="A receber" valor={formatarReais(rel.aReceberCentavos)} detalhe="saldo dos pacotes até o fim do mês" />
            <Indicador rotulo="Recebido" valor={formatarReais(rel.recebidoCentavos)} detalhe="pagamentos do mês" />
            <Indicador rotulo="Despesas" valor={formatarReais(rel.despesasCentavos)} detalhe={`fixas ${formatarReais(totalFixas)} · variáveis ${formatarReais(totalVariaveis)}`} />
            <Indicador rotulo="Saldo de caixa" valor={formatarReais(rel.saldoCaixaCentavos)} detalhe="recebido − despesas" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Cartao>
              <h2 className="font-semibold">Comissões</h2>
              {rel.porFisio.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Nenhuma sessão realizada ou falta cobrada neste mês.</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Fisio</th>
                        <th className="py-2 pr-3 text-right font-medium">Sessões</th>
                        <th className="py-2 pr-3 text-right font-medium">Faltas cobr.</th>
                        <th className="py-2 pr-3 text-right font-medium">Faturado</th>
                        <th className="py-2 text-right font-medium">Comissão</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rel.porFisio.map((f) => (
                        <tr key={f.fisioId} className="border-t border-slate-100">
                          <td className="py-2 pr-3">{nomeFisio(f.fisioId)}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{f.sessoesRealizadas}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{f.faltasCobradas}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{formatarReais(f.faturamentoCentavos)}</td>
                          <td className="py-2 text-right font-medium tabular-nums">{formatarReais(f.comissaoCentavos)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-3 text-xs text-slate-500">
                O percentual de cada fisio é definido em <Link to="/configuracoes" className="underline">Ajustes</Link> e fica gravado em cada sessão no agendamento.
              </p>
            </Cartao>

            <Cartao className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">Despesas</h2>
                  <p className="text-xs text-slate-500">Total do mês: {formatarReais(rel.despesasCentavos)}</p>
                </div>
                {!fechado && (
                  <Botao variante="secundario" onClick={() => setDespesaEditada('nova')} className="px-3 py-1.5">
                    <Plus className="size-4" aria-hidden /> Nova despesa
                  </Botao>
                )}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-6 md:grid-cols-2">
                <section aria-labelledby="titulo-fixas">
                  <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-1">
                    <h3 id="titulo-fixas" className="text-sm font-semibold">Fixas <span className="font-normal text-slate-500">· todo mês</span></h3>
                    <span className="text-sm tabular-nums text-slate-600">{formatarReais(totalFixas)}</span>
                  </div>
                  {fixasDoMes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">Nenhuma despesa fixa. Cadastre aluguel, internet, sistemas etc. uma vez e elas entram sozinhas em todos os meses.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {fixasDoMes.map((f) => (
                        <li key={f.id} className="flex items-center gap-2 py-2">
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{f.descricao}</div>
                            <div className="text-xs text-slate-500">
                              Vence dia {f.diaVencimento} · {f.categoria}
                              {f.fimMes &&
                                (fixas.some((o) => o.inicioMes === proximoMes(f.fimMes!) && o.descricao === f.descricao)
                                  ? ` · novo valor a partir de ${tituloMes(proximoMes(f.fimMes))}`
                                  : ` · última vez em ${tituloMes(f.fimMes)}`)}
                            </div>
                          </div>
                          <span className="tabular-nums">{formatarReais(f.valorCentavos)}</span>
                          {!fechado && (
                            <>
                              <button type="button" aria-label={`Alterar despesa fixa ${f.descricao}`} onClick={() => setFixaEditada({ fixa: f, modo: 'editar' })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                <Pencil className="size-4" />
                              </button>
                              <button type="button" aria-label={`Encerrar despesa fixa ${f.descricao}`} onClick={() => setFixaEditada({ fixa: f, modo: 'encerrar' })} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700">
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
                    <h3 id="titulo-variaveis" className="text-sm font-semibold">Variáveis <span className="font-normal text-slate-500">· só neste mês</span></h3>
                    <span className="text-sm tabular-nums text-slate-600">{formatarReais(totalVariaveis)}</span>
                  </div>
                  {despesas.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">Nenhuma despesa variável lançada neste mês.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {despesas.map((d) => (
                        <li key={d.id} className="flex items-center gap-2 py-2">
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{d.descricao || d.categoria}</div>
                            <div className="text-xs text-slate-500">{dataBR(d.data)} · {d.categoria}</div>
                          </div>
                          <span className="tabular-nums">{formatarReais(d.valorCentavos)}</span>
                          {!fechado && (
                            <>
                              <button type="button" aria-label={`Editar despesa ${d.descricao || d.categoria}`} onClick={() => setDespesaEditada(d)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                                <Pencil className="size-4" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Excluir despesa ${d.descricao || d.categoria}`}
                                onClick={async () => {
                                  if (window.confirm(`Excluir a despesa "${d.descricao || d.categoria}" de ${formatarReais(d.valorCentavos)}?`)) await excluirDespesa(clinica.id, d.id).catch(() => setErro('Não foi possível excluir.'))
                                }}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
              {fechado && <p className="mt-3 text-xs text-slate-500">Mês fechado: os totais são os consolidados no fechamento. Para alterar, reabra o mês.</p>}
            </Cartao>

            {!fechado && (
              <>
                <Cartao>
                  <h2 className="font-semibold">Recebimentos do mês</h2>
                  {recebidosMes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">Nenhum pagamento recebido neste mês.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100 text-sm">
                      {recebidosMes.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                          <Link to={`/pacientes/${p.pacienteId}/financeiro`} className="min-w-0 flex-1 hover:underline">
                            <div className="truncate">{p.pacienteNome}</div>
                            <div className="text-xs text-slate-500">{dataBR(p.data)} · {ROTULO_FORMA[p.forma]}</div>
                          </Link>
                          <span className="tabular-nums">{formatarReais(p.valorCentavos)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Cartao>
                <Cartao>
                  <h2 className="font-semibold">Pacotes vendidos no mês</h2>
                  {vendidosMes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">Nenhum pacote vendido neste mês.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100 text-sm">
                      {vendidosMes.map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                          <Link to={`/pacientes/${p.pacienteId}/financeiro`} className="min-w-0 flex-1 hover:underline">
                            <div className="truncate">{p.pacienteNome}</div>
                            <div className="text-xs text-slate-500">{dataBR(p.dataVenda)} · {p.descricao || `${p.qtdSessoes} sessões`}</div>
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
  return (
    <Modal aberto={!!estado} onFechar={onFechar} titulo={estado?.modo === 'encerrar' ? 'Encerrar despesa fixa' : 'Alterar despesa fixa'} largura="max-w-md">
      {estado?.modo === 'editar' && <FormFixa fixa={estado.fixa} mes={mes} onFechar={onFechar} />}
      {estado?.modo === 'encerrar' && <FormEncerrar fixa={estado.fixa} mes={mes} onFechar={onFechar} />}
    </Modal>
  )
}

function FormEncerrar({ fixa, mes, onFechar }: { fixa: DespesaFixaDoc; mes: string; onFechar: () => void }) {
  const { clinica } = useClinica()
  const [aPartirDe, setAPartirDe] = useState(mes)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (!aPartirDe) return setErro('Escolha o mês.')
    setSalvando(true)
    try {
      await encerrarDespesaFixa(clinica.id, fixa, aPartirDe)
      onFechar()
    } catch {
      setErro('Não foi possível encerrar. Meses já fechados não podem ser alterados.')
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <p className="text-sm text-slate-600">
        <strong>{fixa.descricao}</strong> ({formatarReais(fixa.valorCentavos)}) deixa de ser lançada a partir do mês escolhido. Os meses anteriores continuam com ela.
      </p>
      <Campo rotulo="Parar de lançar a partir de" type="month" value={aPartirDe} min={fixa.inicioMes} onChange={(e) => setAPartirDe(e.target.value)} />
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>Encerrar</Botao>
      </div>
    </form>
  )
}

function FormFixa({ fixa, mes, onFechar }: { fixa: DespesaFixaDoc; mes: string; onFechar: () => void }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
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
    if (!aPartirDe) return setErro('Escolha a partir de quando vale a alteração.')
    setSalvando(true)
    try {
      await alterarDespesaFixa(clinica.id, usuario.uid, fixa, { ...d, categoria }, aPartirDe)
      onFechar()
    } catch {
      setErro('Não foi possível salvar. Meses já fechados não podem ser alterados.')
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <CamposFixa {...{ descricao, setDescricao, categoria, setCategoria, valor, setValor, dia, setDia }} />
      <Campo rotulo="Vale a partir de" type="month" value={aPartirDe} min={fixa.inicioMes} onChange={(e) => setAPartirDe(e.target.value)} />
      <p className="text-xs text-slate-500">Os meses anteriores ao escolhido continuam com o valor antigo (útil para reajuste de aluguel, por exemplo).</p>
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>Salvar</Botao>
      </div>
    </form>
  )
}

function validarFixa(descricao: string, valor: number | null, dia: string) {
  if (!descricao.trim()) return 'Informe a descrição (ex.: aluguel).'
  if (valor == null || valor <= 0) return 'Informe o valor.'
  const n = Number(dia)
  if (!Number.isInteger(n) || n < 1 || n > 31) return 'O dia de vencimento deve ser de 1 a 31.'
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
  return (
    <>
      <Campo rotulo="Descrição" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} placeholder="Ex.: aluguel da sala" />
      <div className="grid grid-cols-2 gap-3">
        <EntradaDinheiro rotulo="Valor mensal" centavos={valor} onChange={setValor} />
        <Campo rotulo="Dia de vencimento" type="number" inputMode="numeric" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
      </div>
      <Selecao rotulo="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} opcoes={[...CATEGORIAS_DESPESA]} />
    </>
  )
}

function ModalDespesa({ estado, mes, onFechar }: { estado: DespesaDoc | 'nova' | null; mes: string; onFechar: () => void }) {
  return (
    <Modal aberto={!!estado} onFechar={onFechar} titulo={estado === 'nova' ? 'Nova despesa' : 'Editar despesa'} largura="max-w-md">
      {estado && <FormDespesa despesa={estado === 'nova' ? null : estado} mes={mes} onFechar={onFechar} />}
    </Modal>
  )
}

function FormDespesa({ despesa, mes, onFechar }: { despesa: DespesaDoc | null; mes: string; onFechar: () => void }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const padraoData = hoje().startsWith(mes) ? hoje() : `${mes}-01`
  const [data, setData] = useState(despesa?.data ?? padraoData)
  const [descricao, setDescricao] = useState(despesa?.descricao ?? '')
  const [categoria, setCategoria] = useState(despesa?.categoria ?? CATEGORIAS_DESPESA[0])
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
      if (!inicio) return setErro('Escolha o primeiro mês.')
      setSalvando(true)
      try {
        await criarDespesaFixa(clinica.id, usuario.uid, { ...d, categoria }, inicio)
        onFechar()
      } catch {
        setErro('Não foi possível salvar. O primeiro mês não pode ser um mês já fechado.')
        setSalvando(false)
      }
      return
    }
    if (valor == null || valor <= 0) return setErro('Informe o valor.')
    if (!data) return setErro('Informe a data.')
    setSalvando(true)
    try {
      await salvarDespesa(clinica.id, usuario.uid, { data, descricao, categoria, valorCentavos: valor }, despesa?.id)
      onFechar()
    } catch {
      setErro('Não foi possível salvar. Despesas de meses fechados não podem ser alteradas.')
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      {!despesa && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">Tipo</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {(
              [
                ['variavel', 'Variável', 'Só neste mês'],
                ['fixa', 'Fixa mensal', 'Repete todo mês'],
              ] as const
            ).map(([v, rotulo, dica]) => (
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
          <Campo rotulo="Começa em" type="month" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          <p className="text-xs text-slate-500">Ela entra automaticamente em todos os meses a partir deste, até você encerrar.</p>
          {erro && <Alerta>{erro}</Alerta>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={salvando}>Salvar</Botao>
          </div>
        </>
      ) : (
        <>
      <div className="grid grid-cols-2 gap-3">
        <EntradaDinheiro rotulo="Valor" centavos={valor} onChange={setValor} />
        <Campo rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </div>
      <Selecao rotulo="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} opcoes={[...CATEGORIAS_DESPESA]} />
      <Campo rotulo="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} placeholder="Ex.: manutenção do aparelho" />
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>Salvar</Botao>
      </div>
        </>
      )}
    </form>
  )
}
