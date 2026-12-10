import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Botao, Selecao } from '../../components/form'
import { Cartao } from '../../components/ui'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import type { FormaPagamento } from '../../domain/financeiro/tipos'
import type { PacoteDoc, PagamentoDoc } from '../../financeiro/servicoFinanceiro'
import { useT } from '../../i18n'
import { formatarData } from '../../lib/datas'

/** Extrato de entradas: cada valor recebido no mês/período, com paciente, referência e forma. */
export function CartaoExtrato({ pagamentos, pacotes }: { pagamentos: PagamentoDoc[]; pacotes: PacoteDoc[] }) {
  const t = useT()
  const e = t.extrato
  const [aberto, setAberto] = useState(false)
  const [forma, setForma] = useState<FormaPagamento | ''>('')

  const ordenados = [...pagamentos].sort((a, b) => a.data.localeCompare(b.data))
  const total = ordenados.reduce((s, p) => s + p.valorCentavos, 0)
  const porForma = new Map<FormaPagamento, number>()
  for (const p of ordenados) porForma.set(p.forma, (porForma.get(p.forma) ?? 0) + p.valorCentavos)
  const visiveis = forma ? ordenados.filter((p) => p.forma === forma) : ordenados
  const totalVisivel = visiveis.reduce((s, p) => s + p.valorCentavos, 0)
  const referente = (p: PagamentoDoc) => {
    const pac = p.pacoteId ? pacotes.find((x) => x.id === p.pacoteId) : undefined
    return pac ? e.pacote(pac.descricao, pac.qtdSessoes) : e.semPacote
  }

  return (
    <Cartao className="lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">{e.titulo}</h2>
          <p className="text-xs text-slate-500">{e.resumo(ordenados.length, formatarReais(total))}</p>
        </div>
        {ordenados.length > 0 && (
          <Botao variante="secundario" onClick={() => setAberto((x) => !x)} aria-expanded={aberto} className="px-3 py-1.5">
            {aberto ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
            {aberto ? e.ocultar : e.ver}
          </Botao>
        )}
      </div>

      {ordenados.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">{e.semEntradas}</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {[...porForma].map(([f, v]) => (
            <li key={f} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              {t.comum.formas[f]} <span className="font-semibold tabular-nums">{formatarReais(v)}</span>
            </li>
          ))}
        </ul>
      )}

      {aberto && ordenados.length > 0 && (
        <div className="mt-4 space-y-3">
          {porForma.size > 1 && (
            <div className="max-w-xs">
              <Selecao
                rotulo={e.filtroForma}
                value={forma}
                onChange={(ev) => setForma(ev.target.value as FormaPagamento | '')}
                opcoes={[{ valor: '', rotulo: e.todas }, ...[...porForma.keys()].map((f) => ({ valor: f, rotulo: t.comum.formas[f] }))]}
              />
            </div>
          )}
          <ul className="divide-y divide-slate-100 text-sm sm:hidden">
            {visiveis.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Link to={`/pacientes/${p.pacienteId}/financeiro`} className="text-brand-texto hover:underline" aria-label={e.abrirPaciente(p.pacienteNome)}>
                    {p.pacienteNome}
                  </Link>
                  <div className="text-xs text-slate-500">
                    {formatarData(p.data)} · {t.comum.formas[p.forma]} · {referente(p)}
                  </div>
                  {p.obs && <div className="text-xs text-slate-500">{p.obs}</div>}
                </div>
                <span className="shrink-0 tabular-nums">{formatarReais(p.valorCentavos)}</span>
              </li>
            ))}
            <li className="flex justify-between py-2 font-semibold">
              <span>{e.total}</span>
              <span className="tabular-nums">{formatarReais(totalVisivel)}</span>
            </li>
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3 font-medium">{e.colData}</th>
                  <th className="py-2 pr-3 font-medium">{e.colPaciente}</th>
                  <th className="py-2 pr-3 font-medium">{e.colReferente}</th>
                  <th className="py-2 pr-3 font-medium">{e.colForma}</th>
                  <th className="py-2 text-right font-medium">{e.colValor}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visiveis.map((p) => (
                  <tr key={p.id} className="align-top">
                    <td className="py-2 pr-3 tabular-nums whitespace-nowrap">{formatarData(p.data)}</td>
                    <td className="py-2 pr-3">
                      <Link to={`/pacientes/${p.pacienteId}/financeiro`} className="text-brand-texto hover:underline" aria-label={e.abrirPaciente(p.pacienteNome)}>
                        {p.pacienteNome}
                      </Link>
                      {p.obs && <div className="text-xs text-slate-500">{p.obs}</div>}
                    </td>
                    <td className="py-2 pr-3">{referente(p)}</td>
                    <td className="py-2 pr-3">{t.comum.formas[p.forma]}</td>
                    <td className="py-2 text-right tabular-nums">{formatarReais(p.valorCentavos)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold">
                  <td colSpan={4} className="py-2">{e.total}</td>
                  <td className="py-2 text-right tabular-nums">{formatarReais(totalVisivel)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </Cartao>
  )
}
