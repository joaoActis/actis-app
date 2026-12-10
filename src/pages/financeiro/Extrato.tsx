import clsx from 'clsx'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alerta, Botao, Selecao } from '../../components/form'
import { Cartao } from '../../components/ui'
import type { SessaoAgenda } from '../../domain/agenda/tipos'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { consomeSessao } from '../../domain/financeiro/sessoes'
import type { FormaPagamento } from '../../domain/financeiro/tipos'
import type { PacoteDoc, PagamentoDoc } from '../../financeiro/servicoFinanceiro'
import { useT } from '../../i18n'
import { formatarData } from '../../lib/datas'

type Aba = 'entradas' | 'faturamento'

/** Uma linha do extrato, igual para entradas e faturamento. */
interface Linha {
  id: string
  data: string
  paciente: string
  link: string
  rotuloLink: string
  obs?: string
  referente: string
  terceira: string // forma (entradas) ou situação (faturamento)
  valor: number
}

/**
 * Extrato do mês/período em duas abas:
 * - Entradas: cada pagamento recebido (bate com "Recebido").
 * - Faturamento: cada sessão realizada/falta cobrada (bate com "Faturamento realizado").
 * `faturamentoRegistrado` = total gravado no fechamento do mês, para avisar se as sessões mudaram depois.
 */
export function CartaoExtrato({
  pagamentos,
  sessoes,
  pacotes,
  faturamentoRegistrado,
}: {
  pagamentos: PagamentoDoc[]
  sessoes: SessaoAgenda[]
  pacotes: PacoteDoc[]
  faturamentoRegistrado?: number
}) {
  const t = useT()
  const e = t.extrato
  const [aba, setAba] = useState<Aba>('entradas')
  const [aberto, setAberto] = useState(false)
  const [forma, setForma] = useState<FormaPagamento | ''>('')
  const [origem, setOrigem] = useState<'' | 'pacote' | 'avulsa'>('')

  const nomePacote = (id: string | null | undefined) => {
    const pac = id ? pacotes.find((x) => x.id === id) : undefined
    return pac ? e.pacote(pac.descricao, pac.qtdSessoes) : e.semPacote
  }

  // Entradas
  const recebidos = [...pagamentos].sort((a, b) => a.data.localeCompare(b.data))
  const totalEntradas = recebidos.reduce((s, p) => s + p.valorCentavos, 0)
  const porForma = new Map<FormaPagamento, number>()
  for (const p of recebidos) porForma.set(p.forma, (porForma.get(p.forma) ?? 0) + p.valorCentavos)

  // Faturamento
  const faturadas = sessoes.filter((s) => consomeSessao(s.status)).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const valorDe = (s: SessaoAgenda) => s.valorSessaoCentavos ?? 0
  const soma = (l: SessaoAgenda[]) => l.reduce((s, x) => s + valorDe(x), 0)
  const totalFaturamento = soma(faturadas)
  const realizadas = faturadas.filter((s) => s.status === 'realizada')
  const faltas = faturadas.filter((s) => s.status === 'falta_cobrada')
  const dePacote = faturadas.filter((s) => s.pacoteId)
  const avulsas = faturadas.filter((s) => !s.pacoteId)
  const misturado = dePacote.length > 0 && avulsas.length > 0

  const ehEntradas = aba === 'entradas'
  const linhas: Linha[] = ehEntradas
    ? recebidos
        .filter((p) => !forma || p.forma === forma)
        .map((p) => ({
          id: p.id,
          data: p.data,
          paciente: p.pacienteNome,
          link: `/pacientes/${p.pacienteId}/financeiro`,
          rotuloLink: e.abrirPaciente(p.pacienteNome),
          obs: p.obs,
          referente: nomePacote(p.pacoteId),
          terceira: t.comum.formas[p.forma],
          valor: p.valorCentavos,
        }))
    : faturadas
        .filter((s) => !origem || (origem === 'pacote') === !!s.pacoteId)
        .map((s) => ({
          id: s.id,
          data: s.inicio.slice(0, 10),
          paciente: s.pacienteNome,
          link: `/agenda/sessoes/${s.id}`,
          rotuloLink: e.abrirSessao(s.pacienteNome),
          referente: s.pacoteId ? nomePacote(s.pacoteId) : e.avulsa,
          terceira: t.comum.status[s.status],
          valor: valorDe(s),
        }))
  const totalLinhas = linhas.reduce((s, l) => s + l.valor, 0)
  const quantidade = ehEntradas ? recebidos.length : faturadas.length
  const diferenca = faturamentoRegistrado !== undefined && faturamentoRegistrado !== totalFaturamento

  const chips: [string, number][] = ehEntradas
    ? [...porForma].map(([f, v]) => [t.comum.formas[f], v])
    : [
        ...(realizadas.length ? [[e.sessoes(realizadas.length), soma(realizadas)] as [string, number]] : []),
        ...(faltas.length ? [[e.faltas(faltas.length), soma(faltas)] as [string, number]] : []),
        ...(misturado
          ? [
              [e.dePacotes, soma(dePacote)] as [string, number],
              [e.deAvulsas, soma(avulsas)] as [string, number],
            ]
          : []),
      ]

  const abas: [Aba, string, number][] = [
    ['entradas', e.abaEntradas, totalEntradas],
    ['faturamento', e.abaFaturamento, totalFaturamento],
  ]

  return (
    <Cartao className="lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{e.titulo}</h2>
        <div role="tablist" className="inline-flex rounded-lg border border-slate-300 bg-slate-50 p-0.5 text-sm">
          {abas.map(([id, rotulo, total]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aba === id}
              onClick={() => {
                setAba(id)
                setAberto(false)
              }}
              className={clsx('rounded-md px-3 py-1.5 font-medium', aba === id ? 'bg-brand text-on-brand' : 'text-slate-700 hover:bg-white')}
            >
              {rotulo} <span className="tabular-nums opacity-80">{formatarReais(total)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm text-slate-600">{ehEntradas ? e.descEntradas : e.descFaturamento}</p>
          <p className="text-xs text-slate-500">
            {ehEntradas ? e.resumoEntradas(quantidade, formatarReais(totalEntradas)) : e.resumoFaturamento(quantidade, formatarReais(totalFaturamento))}
          </p>
        </div>
        {quantidade > 0 && (
          <Botao variante="secundario" onClick={() => setAberto((x) => !x)} aria-expanded={aberto} className="px-3 py-1.5">
            {aberto ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
            {aberto ? e.ocultar : e.ver}
          </Botao>
        )}
      </div>

      {!ehEntradas && diferenca && (
        <div className="mt-3">
          <Alerta tipo="info">{e.diferencaFechado(formatarReais(faturamentoRegistrado ?? 0), formatarReais(totalFaturamento))}</Alerta>
        </div>
      )}

      {quantidade === 0 ? (
        <p className="mt-3 text-sm text-slate-500">{ehEntradas ? e.semEntradas : e.semFaturamento}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {chips.map(([rotulo, valor]) => (
            <li key={rotulo} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              {rotulo} <span className="font-semibold tabular-nums">{formatarReais(valor)}</span>
            </li>
          ))}
        </ul>
      )}

      {aberto && quantidade > 0 && (
        <div className="mt-4 space-y-3">
          {ehEntradas && porForma.size > 1 && (
            <div className="max-w-xs">
              <Selecao
                rotulo={e.filtroForma}
                value={forma}
                onChange={(ev) => setForma(ev.target.value as FormaPagamento | '')}
                opcoes={[{ valor: '', rotulo: e.todas }, ...[...porForma.keys()].map((f) => ({ valor: f, rotulo: t.comum.formas[f] }))]}
              />
            </div>
          )}
          {!ehEntradas && misturado && (
            <div className="max-w-xs">
              <Selecao
                rotulo={e.filtroOrigem}
                value={origem}
                onChange={(ev) => setOrigem(ev.target.value as '' | 'pacote' | 'avulsa')}
                opcoes={[
                  { valor: '', rotulo: e.todas },
                  { valor: 'pacote', rotulo: e.soPacotes },
                  { valor: 'avulsa', rotulo: e.soAvulsas },
                ]}
              />
            </div>
          )}

          <ul className="divide-y divide-slate-100 text-sm sm:hidden">
            {linhas.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Link to={l.link} className="text-brand-texto hover:underline" aria-label={l.rotuloLink}>
                    {l.paciente}
                  </Link>
                  <div className="text-xs text-slate-500">
                    {formatarData(l.data)} · {l.terceira} · {l.referente}
                  </div>
                  {l.obs && <div className="text-xs text-slate-500">{l.obs}</div>}
                </div>
                <span className="shrink-0 tabular-nums">{formatarReais(l.valor)}</span>
              </li>
            ))}
            <li className="flex justify-between py-2 font-semibold">
              <span>{e.total}</span>
              <span className="tabular-nums">{formatarReais(totalLinhas)}</span>
            </li>
          </ul>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3 font-medium">{e.colData}</th>
                  <th className="py-2 pr-3 font-medium">{e.colPaciente}</th>
                  <th className="py-2 pr-3 font-medium">{e.colReferente}</th>
                  <th className="py-2 pr-3 font-medium">{ehEntradas ? e.colForma : e.colSituacao}</th>
                  <th className="py-2 text-right font-medium">{e.colValor}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {linhas.map((l) => (
                  <tr key={l.id} className="align-top">
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{formatarData(l.data)}</td>
                    <td className="py-2 pr-3">
                      <Link to={l.link} className="text-brand-texto hover:underline" aria-label={l.rotuloLink}>
                        {l.paciente}
                      </Link>
                      {l.obs && <div className="text-xs text-slate-500">{l.obs}</div>}
                    </td>
                    <td className="py-2 pr-3">{l.referente}</td>
                    <td className="py-2 pr-3">{l.terceira}</td>
                    <td className="py-2 text-right tabular-nums">{formatarReais(l.valor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td colSpan={4} className="py-2">{e.total}</td>
                  <td className="py-2 text-right tabular-nums">{formatarReais(totalLinhas)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </Cartao>
  )
}
