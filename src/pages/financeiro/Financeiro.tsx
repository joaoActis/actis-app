import { AlertTriangle, ChevronLeft, ChevronRight, Lock, Pencil, Plus, Trash2, Unlock } from 'lucide-react'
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
import { paraPacote, paraPagamento, paraSessao, useTodosPacotes, useTodosPagamentos } from '../../financeiro/hooks'
import {
  caminhoDespesas,
  caminhoFechamentos,
  excluirDespesa,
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

  const carregando = c1 || c2 || c3 || c4 || c5
  const aoVivo = gerarRelatorioMensal(mes, {
    pacotes: pacotes.map(paraPacote),
    pagamentos: pagamentos.map(paraPagamento),
    despesas,
    sessoes: sessoes.map(paraSessao),
  })
  const rel: RelatorioMensal = fechamento?.resumo ?? aoVivo
  const fechado = !!fechamento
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
            <Indicador rotulo="Despesas" valor={formatarReais(rel.despesasCentavos)} />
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

            <Cartao>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">Despesas</h2>
                {!fechado && (
                  <Botao variante="secundario" onClick={() => setDespesaEditada('nova')} className="px-3 py-1.5">
                    <Plus className="size-4" aria-hidden /> Nova despesa
                  </Botao>
                )}
              </div>
              {(fechado ? [] : despesas).length === 0 && !fechado && <p className="mt-2 text-sm text-slate-500">Nenhuma despesa lançada neste mês.</p>}
              {fechado ? (
                <ul className="mt-2 divide-y divide-slate-100 text-sm">
                  {rel.despesasPorCategoria.map((d) => (
                    <li key={d.categoria} className="flex justify-between py-2"><span>{d.categoria}</span><span className="tabular-nums">{formatarReais(d.valorCentavos)}</span></li>
                  ))}
                </ul>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 text-sm">
                  {despesas.map((d) => (
                    <li key={d.id} className="flex items-center gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{d.descricao || d.categoria}</div>
                        <div className="text-xs text-slate-500">{dataBR(d.data)} · {d.categoria}</div>
                      </div>
                      <span className="tabular-nums">{formatarReais(d.valorCentavos)}</span>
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
                    </li>
                  ))}
                </ul>
              )}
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
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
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
      <div className="grid grid-cols-2 gap-3">
        <EntradaDinheiro rotulo="Valor" centavos={valor} onChange={setValor} />
        <Campo rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </div>
      <Selecao rotulo="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} opcoes={[...CATEGORIAS_DESPESA]} />
      <Campo rotulo="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} placeholder="Ex.: aluguel da sala" />
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>Salvar</Botao>
      </div>
    </form>
  )
}
