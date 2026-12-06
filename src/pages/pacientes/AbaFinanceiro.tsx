import clsx from 'clsx'
import { CalendarPlus, Link2, Package, Plus, Trash2, Wallet } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPaciente } from '../../agenda/hooks'
import { vincularAoPacote } from '../../agenda/servicoAgenda'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, Carregando, EntradaDinheiro, Modal, Selecao } from '../../components/form'
import { Cartao, Indicador } from '../../components/ui'
import type { SessaoAgenda } from '../../domain/agenda/tipos'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { ocupaVaga, saldoDoPacote, saldoDoPaciente, totalPago, valoresParaNovasSessoes } from '../../domain/financeiro/sessoes'
import { ROTULO_FORMA, type FormaPagamento } from '../../domain/financeiro/tipos'
import { paraPacote, paraPagamento, paraSessao, usePacotesPaciente, usePagamentosPaciente } from '../../financeiro/hooks'
import { excluirPacote, excluirPagamento, registrarPagamento, venderPacote, type NovoPagamento, type PacoteDoc, type PagamentoDoc } from '../../financeiro/servicoFinanceiro'
import { dataBR, hoje } from '../../lib/datas'
import { ModalAgendar, type PedidoAgendamento } from '../agenda/ModalAgendar'
import { usePaciente } from './PerfilPaciente'

const FORMAS = Object.entries(ROTULO_FORMA).map(([valor, rotulo]) => ({ valor, rotulo }))

export function AbaFinanceiroPaciente() {
  const { clinica, membro } = useClinica()
  const { paciente } = usePaciente()
  const ehDono = membro.papel === 'dono'
  const { dados: pacotes, carregando: c1 } = usePacotesPaciente(clinica.id, paciente.id, ehDono)
  const { dados: pagamentos, carregando: c2 } = usePagamentosPaciente(clinica.id, paciente.id, ehDono)
  const { dados: sessoes, carregando: c3 } = useSessoesPaciente(clinica.id, paciente.id)
  const [vendendo, setVendendo] = useState(false)
  const [pagando, setPagando] = useState<{ pacoteId: string | null } | null>(null)
  const [agendar, setAgendar] = useState<PedidoAgendamento | null>(null)
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)

  if (!ehDono) return <Alerta tipo="info">O financeiro do paciente é visível apenas para a responsável/o responsável pela clínica.</Alerta>
  if (c1 || c2 || c3) return <Carregando />

  const saldo = saldoDoPaciente(pacotes.map(paraPacote), pagamentos.map(paraPagamento), sessoes.map(paraSessao))
  const avulsas = sessoes.filter((s) => !s.pacoteId && s.status !== 'remarcada')
  const semPacote = sessoes
    .filter((s) => !s.pacoteId && ocupaVaga(s.status))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Total contratado" valor={formatarReais(saldo.devidoCentavos)} detalhe="pacotes + avulsas realizadas" />
        <Indicador rotulo="Total pago" valor={formatarReais(saldo.pagoCentavos)} />
        <Indicador
          rotulo={saldo.saldoCentavos >= 0 ? 'Em aberto' : 'Crédito do paciente'}
          valor={formatarReais(Math.abs(saldo.saldoCentavos))}
          destaque={saldo.saldoCentavos > 0}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setVendendo(true)} disabled={!paciente.ativo}>
          <Package className="size-4" aria-hidden /> Vender pacote
        </Botao>
        <Botao variante="secundario" onClick={() => setPagando({ pacoteId: null })}>
          <Wallet className="size-4" aria-hidden /> Registrar pagamento
        </Botao>
      </div>
      {mensagem && <Alerta tipo={mensagem.tipo}>{mensagem.texto}</Alerta>}

      <section>
        <h2 className="mb-2 font-semibold">Pacotes</h2>
        {pacotes.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum pacote vendido para este paciente.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {pacotes.map((p) => (
              <CartaoPacote
                key={p.id}
                pacote={p}
                sessoes={sessoes}
                pagamentos={pagamentos}
                semPacote={semPacote}
                onPagar={() => setPagando({ pacoteId: p.id })}
                onAgendar={(livres) => setAgendar({ data: hoje(), horario: '08:00', pacienteId: paciente.id, pacoteId: p.id, quantidade: livres })}
                onMensagem={setMensagem}
              />
            ))}
          </div>
        )}
      </section>

      {avulsas.some((s) => (s.valorSessaoCentavos ?? 0) > 0) && (
        <section>
          <h2 className="mb-2 font-semibold">Sessões avulsas</h2>
          <Cartao className="p-0">
            <ul className="divide-y divide-slate-100 text-sm">
              {avulsas.filter((s) => (s.valorSessaoCentavos ?? 0) > 0).map((s) => (
                <li key={s.id} className="flex justify-between gap-3 px-4 py-2.5">
                  <span>{dataBR(s.inicio.slice(0, 10))} · {s.status === 'agendada' ? 'agendada' : s.status === 'realizada' ? 'realizada' : s.status === 'falta_cobrada' ? 'falta cobrada' : 'falta não cobrada'}</span>
                  <span className="tabular-nums">{formatarReais(s.valorSessaoCentavos ?? 0)}</span>
                </li>
              ))}
            </ul>
          </Cartao>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Pagamentos</h2>
        {pagamentos.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum pagamento registrado.</p>
        ) : (
          <Cartao className="p-0">
            <ul className="divide-y divide-slate-100 text-sm">
              {pagamentos.map((pg) => (
                <LinhaPagamento key={pg.id} pg={pg} pacote={pacotes.find((p) => p.id === pg.pacoteId)} onMensagem={setMensagem} />
              ))}
            </ul>
          </Cartao>
        )}
      </section>

      <ModalVenderPacote aberto={vendendo} onFechar={() => setVendendo(false)} onVendido={(id, qtd) => setAgendar({ data: hoje(), horario: '08:00', pacienteId: paciente.id, pacoteId: id, quantidade: qtd })} />
      <ModalPagamento estado={pagando} pacotes={pacotes} onFechar={() => setPagando(null)} />
      <ModalAgendar pedido={agendar} onFechar={() => setAgendar(null)} pacientes={[{ id: paciente.id, nome: paciente.nome }]} />
    </div>
  )
}

function CartaoPacote({
  pacote,
  sessoes,
  pagamentos,
  semPacote,
  onPagar,
  onAgendar,
  onMensagem,
}: {
  pacote: PacoteDoc
  sessoes: SessaoAgenda[]
  pagamentos: PagamentoDoc[]
  semPacote: SessaoAgenda[]
  onPagar: () => void
  onAgendar: (livres: number) => void
  onMensagem: (m: { tipo: 'erro' | 'sucesso'; texto: string } | null) => void
}) {
  const { clinica } = useClinica()
  const [ocupado, setOcupado] = useState(false)
  const s = saldoDoPacote(pacote, sessoes.map(paraSessao))
  const pago = totalPago(pagamentos.map(paraPagamento), { pacoteId: pacote.id })
  const ocupadas = sessoes.filter((x) => x.pacoteId === pacote.id && ocupaVaga(x.status))
  const livres = pacote.qtdSessoes - ocupadas.length
  const vinculaveis = semPacote.filter((x) => x.inicio.slice(0, 10) >= pacote.dataVenda).slice(0, Math.max(livres, 0))
  const temSessoes = sessoes.some((x) => x.pacoteId === pacote.id)
  const pct = Math.min(100, (s.consumidas / pacote.qtdSessoes) * 100)

  async function vincular() {
    setOcupado(true)
    onMensagem(null)
    try {
      const valores = valoresParaNovasSessoes(pacote, ocupadas.map((x) => x.valorSessaoCentavos ?? 0), vinculaveis.length)
      await vincularAoPacote(clinica.id, pacote.id, vinculaveis.map((x, i) => ({ id: x.id, valorCentavos: valores[i] })))
      onMensagem({ tipo: 'sucesso', texto: `${vinculaveis.length} sessão(ões) vinculada(s) ao pacote.` })
    } catch {
      onMensagem({ tipo: 'erro', texto: 'Não foi possível vincular. Sessões de meses já fechados não podem mudar de pacote.' })
    } finally {
      setOcupado(false)
    }
  }

  async function excluir() {
    if (!window.confirm('Excluir este pacote e os pagamentos registrados nele?')) return
    try {
      await excluirPacote(clinica.id, pacote.id, pagamentos.filter((p) => p.pacoteId === pacote.id).map((p) => p.id))
    } catch {
      onMensagem({ tipo: 'erro', texto: 'Não foi possível excluir. Pacotes de meses fechados não podem ser excluídos.' })
    }
  }

  return (
    <Cartao>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{pacote.descricao || `Pacote de ${pacote.qtdSessoes} sessões`}</h3>
          <p className="text-sm text-slate-500">
            Vendido em {dataBR(pacote.dataVenda)} · {formatarReais(pacote.valorTotalCentavos)}
          </p>
        </div>
        {s.acabando && s.restantes > 0 && <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Acabando</span>}
        {s.restantes === 0 && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">Concluído</span>}
      </div>

      <div className="mt-4">
        <div className="flex justify-between text-xs text-slate-600">
          <span>{s.consumidas} de {pacote.qtdSessoes} sessões usadas</span>
          <span>{s.agendadas} agendada(s){s.semAgendar > 0 && ` · ${s.semAgendar} sem agendar`}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={s.consumidas} aria-valuemin={0} aria-valuemax={pacote.qtdSessoes} aria-label="Sessões usadas">
          <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div><dt className="text-xs text-slate-500">Pago</dt><dd className="tabular-nums">{formatarReais(pago)}</dd></div>
        <div>
          <dt className="text-xs text-slate-500">Falta pagar</dt>
          <dd className={clsx('tabular-nums', pacote.valorTotalCentavos - pago > 0 && 'font-medium text-amber-800')}>{formatarReais(Math.max(pacote.valorTotalCentavos - pago, 0))}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <Botao variante="secundario" onClick={onPagar} className="px-3 py-2">
          <Wallet className="size-4" aria-hidden /> Pagamento
        </Botao>
        {livres > 0 && (
          <Botao variante="secundario" onClick={() => onAgendar(livres)} className="px-3 py-2">
            <CalendarPlus className="size-4" aria-hidden /> Agendar {livres} sessão(ões)
          </Botao>
        )}
        {vinculaveis.length > 0 && (
          <Botao variante="secundario" onClick={vincular} carregando={ocupado} className="px-3 py-2" title="Liga ao pacote as sessões deste paciente que estão sem pacote">
            <Link2 className="size-4" aria-hidden /> Vincular {vinculaveis.length} sessão(ões) já agendada(s)
          </Botao>
        )}
        {!temSessoes && (
          <Botao variante="texto" onClick={excluir} className="text-red-700">
            <Trash2 className="size-4" aria-hidden /> Excluir
          </Botao>
        )}
      </div>
    </Cartao>
  )
}

function LinhaPagamento({ pg, pacote, onMensagem }: { pg: PagamentoDoc; pacote?: PacoteDoc; onMensagem: (m: { tipo: 'erro' | 'sucesso'; texto: string } | null) => void }) {
  const { clinica } = useClinica()
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="font-medium tabular-nums">{formatarReais(pg.valorCentavos)}</div>
        <div className="truncate text-xs text-slate-500">
          {dataBR(pg.data)} · {ROTULO_FORMA[pg.forma]} · {pacote ? pacote.descricao || 'Pacote' : 'Avulso'}
          {pg.obs && ` · ${pg.obs}`}
        </div>
      </div>
      <button
        type="button"
        aria-label="Excluir pagamento"
        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
        onClick={async () => {
          if (!window.confirm(`Excluir o pagamento de ${formatarReais(pg.valorCentavos)} em ${dataBR(pg.data)}?`)) return
          try {
            await excluirPagamento(clinica.id, pg.id)
          } catch {
            onMensagem({ tipo: 'erro', texto: 'Não foi possível excluir. Pagamentos de meses fechados não podem ser alterados.' })
          }
        }}
      >
        <Trash2 className="size-4" />
      </button>
    </li>
  )
}

type RascunhoPagamento = Omit<NovoPagamento, 'valorCentavos'> & { valorCentavos: number | null }

function CamposPagamento({ pg, onChange }: { pg: RascunhoPagamento; onChange: (p: RascunhoPagamento) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <EntradaDinheiro rotulo="Valor" centavos={pg.valorCentavos} onChange={(valorCentavos) => onChange({ ...pg, valorCentavos })} />
      <Campo rotulo="Data" type="date" value={pg.data} onChange={(e) => onChange({ ...pg, data: e.target.value })} />
      <Selecao rotulo="Forma" value={pg.forma} onChange={(e) => onChange({ ...pg, forma: e.target.value as FormaPagamento })} opcoes={FORMAS} />
      <Campo rotulo="Observação" value={pg.obs} onChange={(e) => onChange({ ...pg, obs: e.target.value })} maxLength={300} placeholder="Ex.: 1ª parcela" />
    </div>
  )
}

const pagamentoVazio = (): RascunhoPagamento => ({ data: hoje(), valorCentavos: null, forma: 'pix', obs: '' })

function ModalVenderPacote({ aberto, onFechar, onVendido }: { aberto: boolean; onFechar: () => void; onVendido: (pacoteId: string, qtd: number) => void }) {
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Vender pacote" largura="max-w-lg">
      {aberto && <FormPacote onFechar={onFechar} onVendido={onVendido} />}
    </Modal>
  )
}

function FormPacote({ onFechar, onVendido }: { onFechar: () => void; onVendido: (pacoteId: string, qtd: number) => void }) {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const usuario = useUsuario()
  const [qtd, setQtd] = useState('12')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState<number | null>(null)
  const [dataVenda, setDataVenda] = useState(hoje())
  const [comPagamento, setComPagamento] = useState(true)
  const [pg, setPg] = useState(pagamentoVazio)
  const [agendarDepois, setAgendarDepois] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const n = Number(qtd)

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    if (!Number.isInteger(n) || n < 1 || n > 200) return setErro('Quantidade de sessões entre 1 e 200.')
    if (valor == null || valor <= 0) return setErro('Informe o valor do pacote.')
    if (!dataVenda) return setErro('Informe a data da venda.')
    if (comPagamento && (pg.valorCentavos == null || pg.valorCentavos <= 0)) return setErro('Informe o valor do pagamento ou desmarque a opção.')
    setSalvando(true)
    try {
      const id = await venderPacote(
        clinica.id,
        usuario.uid,
        { pacienteId: paciente.id, pacienteNome: paciente.nome, descricao: descricao || `${n} sessões`, valorTotalCentavos: valor, qtdSessoes: n, dataVenda },
        comPagamento ? { ...pg, valorCentavos: pg.valorCentavos! } : undefined,
      )
      onFechar()
      if (agendarDepois) onVendido(id, n)
    } catch {
      setErro('Não foi possível salvar. Se a data da venda for de um mês já fechado, reabra o mês em Relatórios.')
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Nº de sessões" type="number" inputMode="numeric" min={1} max={200} value={qtd} onChange={(e) => setQtd(e.target.value)} />
        <EntradaDinheiro rotulo="Valor total" centavos={valor} onChange={setValor} />
        <Campo rotulo="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={120} placeholder={`${n || 12} sessões`} />
        <Campo rotulo="Data da venda" type="date" value={dataVenda} onChange={(e) => setDataVenda(e.target.value)} />
      </div>
      {valor != null && n > 0 && <p className="text-sm text-slate-600">Cada sessão vale {formatarReais(Math.floor(valor / n))}.</p>}

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={comPagamento} onChange={(e) => setComPagamento(e.target.checked)} className="size-4 accent-[var(--brand)]" />
        Registrar um pagamento agora
      </label>
      {comPagamento && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <CamposPagamento pg={pg} onChange={setPg} />
        </div>
      )}

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={agendarDepois} onChange={(e) => setAgendarDepois(e.target.checked)} className="size-4 accent-[var(--brand)]" />
        Agendar as sessões em seguida
      </label>

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>
          <Plus className="size-4" aria-hidden /> Salvar pacote
        </Botao>
      </div>
    </form>
  )
}

function ModalPagamento({ estado, pacotes, onFechar }: { estado: { pacoteId: string | null } | null; pacotes: PacoteDoc[]; onFechar: () => void }) {
  return (
    <Modal aberto={!!estado} onFechar={onFechar} titulo="Registrar pagamento" largura="max-w-lg">
      {estado && <FormPagamento inicial={estado.pacoteId} pacotes={pacotes} onFechar={onFechar} />}
    </Modal>
  )
}

function FormPagamento({ inicial, pacotes, onFechar }: { inicial: string | null; pacotes: PacoteDoc[]; onFechar: () => void }) {
  const { clinica } = useClinica()
  const { paciente } = usePaciente()
  const usuario = useUsuario()
  const [pacoteId, setPacoteId] = useState(inicial ?? '')
  const [pg, setPg] = useState(pagamentoVazio)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (pg.valorCentavos == null || pg.valorCentavos <= 0) return setErro('Informe o valor.')
    if (!pg.data) return setErro('Informe a data.')
    setSalvando(true)
    try {
      await registrarPagamento(clinica.id, usuario.uid, { id: paciente.id, nome: paciente.nome }, pacoteId || null, { ...pg, valorCentavos: pg.valorCentavos })
      onFechar()
    } catch {
      setErro('Não foi possível salvar. Se a data for de um mês já fechado, reabra o mês em Relatórios.')
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Selecao
        rotulo="Referente a"
        value={pacoteId}
        onChange={(e) => setPacoteId(e.target.value)}
        opcoes={[...pacotes.map((p) => ({ valor: p.id, rotulo: `${p.descricao || 'Pacote'} (${dataBR(p.dataVenda)})` })), { valor: '', rotulo: 'Sessões avulsas' }]}
      />
      <CamposPagamento pg={pg} onChange={setPg} />
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>Salvar pagamento</Botao>
      </div>
    </form>
  )
}
