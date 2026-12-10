// Resultado da clínica e conta das comissões (fora das despesas).
import clsx from 'clsx'
import { HandCoins, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, EntradaDinheiro, Modal, Selecao } from '../../components/form'
import { Cartao } from '../../components/ui'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import type { ContaComissaoFisio, ResumoFisio } from '../../domain/financeiro/relatorioMensal'
import { excluirPagamentoComissao, registrarPagamentoComissao, type PagamentoComissaoDoc } from '../../financeiro/servicoFinanceiro'
import { useT } from '../../i18n'
import { formatarData, hoje } from '../../lib/datas'

/** A conta do resultado: realizado − comissões − despesas = resultado. */
export function CartaoResultado({
  realizado,
  comissoes,
  despesas,
  resultado,
  periodo,
}: {
  realizado: number
  comissoes: number
  despesas: number
  resultado: number
  periodo?: boolean
}) {
  const c = useT().comissoes
  const linhas: [string, number][] = [
    [c.linhaRealizado, realizado],
    [c.linhaComissoes, -comissoes],
    [c.linhaDespesas, -despesas],
  ]
  return (
    <Cartao className="mt-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{c.resultado}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{periodo ? c.resultadoDescPeriodo : c.resultadoDescMes}</p>
          <dl className="mt-3 grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm">
            {linhas.map(([rotulo, v]) => (
              <div key={rotulo} className="contents">
                <dt className="text-slate-600">{rotulo}</dt>
                <dd className="text-right tabular-nums">{formatarReais(Math.abs(v))}</dd>
              </div>
            ))}
            <div className="contents">
              <dt className="border-t border-slate-200 pt-1 font-semibold">{c.linhaResultado}</dt>
              <dd className={clsx('border-t border-slate-200 pt-1 text-right font-semibold tabular-nums', resultado < 0 && 'text-red-700')}>{formatarReais(resultado)}</dd>
            </div>
          </dl>
        </div>
        <div className="text-right">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{c.colResultado}</div>
          <div className={clsx('mt-1 text-3xl font-semibold tabular-nums', resultado < 0 ? 'text-red-700' : 'text-emerald-700')}>{formatarReais(resultado)}</div>
        </div>
      </div>
    </Cartao>
  )
}

interface LinhaComissao {
  fisioId: string
  sessoes: number
  faltas: number
  faturado: number
  gerada: number
  paga: number
  aPagar: number
}

/** Junta o resumo do mês (gerada/paga no mês) com a conta corrente (a pagar acumulado). */
function linhasComissao(porFisio: ResumoFisio[], conta: ContaComissaoFisio[]): LinhaComissao[] {
  const mapa = new Map<string, LinhaComissao>()
  const de = (fisioId: string) => {
    const l = mapa.get(fisioId) ?? { fisioId, sessoes: 0, faltas: 0, faturado: 0, gerada: 0, paga: 0, aPagar: 0 }
    mapa.set(fisioId, l)
    return l
  }
  for (const f of porFisio) {
    const l = de(f.fisioId)
    l.sessoes = f.sessoesRealizadas
    l.faltas = f.faltasCobradas
    l.faturado = f.faturamentoCentavos
    l.gerada = f.comissaoCentavos
    l.paga = f.comissaoPagaCentavos ?? 0
  }
  for (const c of conta) if (c.aPagarCentavos !== 0 || mapa.has(c.fisioId)) de(c.fisioId).aPagar = c.aPagarCentavos
  return [...mapa.values()].sort((a, b) => b.faturado - a.faturado || b.aPagar - a.aPagar)
}

/** Cartão de comissões do mês: gerada, paga e a pagar por fisio, com registro de pagamento. */
export function CartaoComissoesMes({
  mes,
  porFisio,
  conta,
  pagamentosMes,
  fechado,
  nomeFisio,
}: {
  mes: string
  porFisio: ResumoFisio[]
  /** Conta corrente até o fim do mês (nula = ainda carregando). */
  conta: ContaComissaoFisio[] | null
  pagamentosMes: PagamentoComissaoDoc[]
  fechado: boolean
  nomeFisio: (uid: string) => string
}) {
  const t = useT()
  const f = t.financeiro
  const c = t.comissoes
  const { clinica } = useClinica()
  const [pagando, setPagando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const linhas = linhasComissao(porFisio, conta ?? [])
  const total = (v: (l: LinhaComissao) => number) => linhas.reduce((s, l) => s + v(l), 0)
  const aPagarDe = (uid: string) => conta?.find((x) => x.fisioId === uid)?.aPagarCentavos ?? 0
  const r$ = formatarReais

  return (
    <Cartao className="lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-semibold">{c.titulo}</h2>
        {!fechado && linhas.length > 0 && (
          <Botao variante="secundario" onClick={() => setPagando(linhas[0].fisioId)} className="px-3 py-1.5">
            <HandCoins className="size-4" aria-hidden /> {c.registrar}
          </Botao>
        )}
      </div>
      {linhas.length === 0 ? (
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
                <th className="py-2 pr-3 text-right font-medium">{c.colGerada}</th>
                <th className="py-2 pr-3 text-right font-medium">{c.colPaga}</th>
                <th className="py-2 text-right font-medium" title={c.aPagarDica}>{c.colAPagar}</th>
                {!fechado && <th className="w-8" aria-hidden />}
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.fisioId} className="border-t border-slate-100">
                  <td className="py-2 pr-3">{nomeFisio(l.fisioId)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{l.sessoes}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{l.faltas}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r$(l.faturado)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r$(l.gerada)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r$(l.paga)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">
                    {conta == null ? '…' : l.aPagar < 0 ? `${r$(-l.aPagar)} ${c.pagoAdiantado}` : r$(l.aPagar)}
                  </td>
                  {!fechado && (
                    <td className="py-1 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => setPagando(l.fisioId)}
                        aria-label={c.registrarDe(nomeFisio(l.fisioId))}
                        title={c.registrarDe(nomeFisio(l.fisioId))}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <HandCoins className="size-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            {linhas.length > 1 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 font-semibold">
                  <td className="py-2 pr-3">{t.balanco.total}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{total((l) => l.sessoes)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{total((l) => l.faltas)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r$(total((l) => l.faturado))}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r$(total((l) => l.gerada))}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r$(total((l) => l.paga))}</td>
                  <td className="py-2 text-right tabular-nums">{conta == null ? '…' : r$(total((l) => l.aPagar))}</td>
                  {!fechado && <td />}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {pagamentosMes.length > 0 && (
        <section className="mt-4" aria-labelledby="titulo-pagas">
          <h3 id="titulo-pagas" className="border-b border-slate-100 pb-1 text-sm font-semibold">{c.pagasNoMes}</h3>
          <ul className="divide-y divide-slate-100 text-sm">
            {pagamentosMes.map((p) => {
              const nome = nomeFisio(p.fisioId)
              return (
                <li key={p.id} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{nome}</div>
                    <div className="text-xs text-slate-500">
                      {formatarData(p.data)}
                      {p.obs && ` · ${p.obs}`}
                    </div>
                  </div>
                  <span className="tabular-nums">{r$(p.valorCentavos)}</span>
                  {!fechado && (
                    <button
                      type="button"
                      aria-label={c.excluirDe(nome, r$(p.valorCentavos))}
                      onClick={async () => {
                        if (window.confirm(c.confirmarExcluir(nome, r$(p.valorCentavos)))) await excluirPagamentoComissao(clinica.id, p.id).catch(() => setErro(c.erroExcluir))
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {erro && <div className="mt-3"><Alerta>{erro}</Alerta></div>}

      <p className="mt-3 text-xs text-slate-500">
        {c.nota} {f.comissaoNota} <Link to="/configuracoes" className="underline">{t.comum.nav.ajustes}</Link> {f.comissaoNota2}
      </p>

      <Modal aberto={pagando != null} onFechar={() => setPagando(null)} titulo={c.modalTitulo} largura="max-w-md">
        {pagando != null && (
          <FormPagamentoComissao
            mes={mes}
            fisioInicial={pagando}
            fisios={linhas.map((l) => ({ valor: l.fisioId, rotulo: nomeFisio(l.fisioId) }))}
            aPagarDe={aPagarDe}
            onFechar={() => setPagando(null)}
          />
        )}
      </Modal>
    </Cartao>
  )
}

function FormPagamentoComissao({
  mes,
  fisioInicial,
  fisios,
  aPagarDe,
  onFechar,
}: {
  mes: string
  fisioInicial: string
  fisios: { valor: string; rotulo: string }[]
  aPagarDe: (uid: string) => number
  onFechar: () => void
}) {
  const t = useT()
  const f = t.financeiro
  const c = t.comissoes
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const sugerido = (uid: string) => Math.max(aPagarDe(uid), 0) || null
  const [fisioId, setFisioId] = useState(fisioInicial)
  const [valor, setValor] = useState<number | null>(sugerido(fisioInicial))
  const [data, setData] = useState(hoje().startsWith(mes) ? hoje() : `${mes}-01`)
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    if (!fisioId) return setErro(c.escolhaFisio)
    if (valor == null || valor <= 0) return setErro(f.informeValor)
    if (!data) return setErro(f.informeData)
    setSalvando(true)
    try {
      await registrarPagamentoComissao(clinica.id, usuario.uid, { fisioId, data, valorCentavos: valor, obs })
      onFechar()
    } catch {
      setErro(c.erroSalvar)
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Selecao
        rotulo={c.fisio}
        value={fisioId}
        onChange={(e) => {
          setFisioId(e.target.value)
          setValor(sugerido(e.target.value))
        }}
        opcoes={fisios}
      />
      <p className="-mt-2 text-xs text-slate-500">{c.aPagarHoje(formatarReais(aPagarDe(fisioId)))}</p>
      <div className="grid grid-cols-2 gap-3">
        <EntradaDinheiro rotulo={f.valor} centavos={valor} onChange={setValor} />
        <Campo rotulo={f.data} type="date" value={data} onChange={(e) => setData(e.target.value)} />
      </div>
      <Campo rotulo={c.obs} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={300} placeholder={c.obsExemplo} />
      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 pt-2">
        <Botao variante="secundario" onClick={onFechar}>{t.comum.acoes.cancelar}</Botao>
        <Botao type="submit" carregando={salvando}>{t.comum.acoes.salvar}</Botao>
      </div>
    </form>
  )
}
