import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Cartao, Indicador, TituloPagina } from '../components/ui'
import { formatarReais } from '../domain/financeiro/dinheiro'
import { despesasExemplo, pacoteExemplo, sessoesDoExemplo } from '../domain/financeiro/exemplo'
import { dataDeFechamento } from '../domain/financeiro/fechamento'
import { gerarRelatorioMensal } from '../domain/financeiro/relatorioMensal'
import { saldoDoPacote } from '../domain/financeiro/sessoes'
import { ROTULO_STATUS, type StatusSessao } from '../domain/financeiro/tipos'

const CENARIOS: { id: string; rotulo: string; status: Partial<Record<number, StatusSessao>> }[] = [
  { id: 'normal', rotulo: 'Todas realizadas', status: {} },
  { id: 'cobrada', rotulo: 'Com 1 falta cobrada', status: { 2: 'falta_cobrada' } },
  { id: 'naoCobrada', rotulo: 'Com 1 falta não cobrada', status: { 2: 'falta_nao_cobrada' } },
]
const MESES = [
  { id: '2026-11', rotulo: 'Novembro/2026' },
  { id: '2026-12', rotulo: 'Dezembro/2026' },
]
const DIA_FECHAMENTO = 2

function dataBR(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

function Seletor<T extends string>({ opcoes, valor, onChange, rotulo }: { opcoes: { id: T; rotulo: string }[]; valor: T; onChange: (v: T) => void; rotulo: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
      {opcoes.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={valor === o.id}
          onClick={() => onChange(o.id)}
          className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', valor === o.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  )
}

export function Financeiro() {
  const [mes, setMes] = useState('2026-11')
  const [cenario, setCenario] = useState('normal')

  const sessoes = useMemo(() => sessoesDoExemplo(CENARIOS.find((c) => c.id === cenario)!.status), [cenario])
  const rel = gerarRelatorioMensal(mes, { pacotes: [pacoteExemplo], sessoes, despesas: despesasExemplo })
  const saldo = saldoDoPacote(pacoteExemplo, sessoes)

  return (
    <>
      <TituloPagina titulo="Financeiro" descricao="Simulação das regras financeiras com dados fictícios. Os dados reais chegam na fase do Financeiro." />

      <Cartao className="mb-6 bg-amber-50 border-amber-200 text-sm text-amber-900">
        Exemplo: pacote de <strong>{formatarReais(pacoteExemplo.valorTotalCentavos)}</strong> para{' '}
        <strong>{pacoteExemplo.qtdSessoes} sessões</strong> (3x/semana), vendido em {dataBR(pacoteExemplo.dataVenda)}, pago em 2 parcelas.
        Fisio com comissão de 40%. Fechamento todo dia {DIA_FECHAMENTO}.
      </Cartao>

      <div className="mb-6 flex flex-wrap gap-3">
        <Seletor rotulo="Mês" opcoes={MESES} valor={mes} onChange={setMes} />
        <Seletor rotulo="Cenário" opcoes={CENARIOS} valor={cenario} onChange={setCenario} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Faturamento realizado" valor={formatarReais(rel.realizadoCentavos)} detalhe="sessões feitas + faltas cobradas" destaque />
        <Indicador rotulo="Vendido no mês" valor={formatarReais(rel.vendidoCentavos)} detalhe="pacotes fechados" />
        <Indicador rotulo="Saldo de caixa" valor={formatarReais(rel.saldoCaixaCentavos)} detalhe={`recebido ${formatarReais(rel.recebidoCentavos)} − despesas ${formatarReais(rel.despesasCentavos)}`} />
        <Indicador rotulo="A receber" valor={formatarReais(rel.aReceberCentavos)} detalhe="parcelas em aberto" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Cartao>
          <h2 className="font-semibold">Comissões do mês</h2>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs uppercase text-slate-500">
              <tr><th className="py-2 pr-3 font-medium">Fisio</th><th className="pr-3 text-right font-medium">Sessões</th><th className="pr-3 text-right font-medium">Faltas cobr.</th><th className="text-right font-medium">Comissão</th></tr>
            </thead>
            <tbody>
              {rel.porFisio.map((f) => (
                <tr key={f.fisioId} className="border-t border-slate-100">
                  <td className="py-2">Ana (exemplo)</td>
                  <td className="pr-3 text-right tabular-nums">{f.sessoesRealizadas}</td>
                  <td className="pr-3 text-right tabular-nums">{f.faltasCobradas}</td>
                  <td className="text-right font-medium tabular-nums">{formatarReais(f.comissaoCentavos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs text-slate-500">
            Relatório de {MESES.find((m) => m.id === mes)!.rotulo} será consolidado e travado em {dataBR(dataDeFechamento(mes, DIA_FECHAMENTO))}.
          </p>
        </Cartao>

        <Cartao>
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Pacote do paciente</h2>
            <span className="text-sm text-slate-500">{saldo.consumidas} de {pacoteExemplo.qtdSessoes} usadas</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-brand" style={{ width: `${(saldo.consumidas / pacoteExemplo.qtdSessoes) * 100}%` }} />
          </div>
          {saldo.restantes > 0 && <p className="mt-2 text-sm text-amber-700">Restam {saldo.restantes} sessões no pacote.</p>}
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
            {sessoes.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <span className={clsx('size-2 rounded-full', s.status === 'realizada' ? 'bg-emerald-500' : s.status === 'falta_cobrada' ? 'bg-amber-500' : 'bg-slate-300')} aria-hidden />
                <span className="tabular-nums">{dataBR(s.inicio).slice(0, 5)}</span>
                {s.status !== 'realizada' && <span className="truncate text-xs text-slate-500">{ROTULO_STATUS[s.status]}</span>}
              </li>
            ))}
          </ul>
        </Cartao>
      </div>
    </>
  )
}
