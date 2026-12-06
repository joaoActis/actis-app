import { ChevronRight, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useClinica } from '../clinica/ClinicaProvider'
import { Alerta, Carregando } from '../components/form'
import { Cartao, EmConstrucao, TituloPagina } from '../components/ui'
import { nomeMes } from '../domain/agenda/datas'
import { formatarReais } from '../domain/financeiro/dinheiro'
import { caminhoFechamentos, type FechamentoDoc } from '../financeiro/servicoFinanceiro'
import { useColecao } from '../lib/useFirestore'

export function Relatorios() {
  const { clinica, membro } = useClinica()
  const dono = membro.papel === 'dono'
  const { dados: fechamentos, carregando } = useColecao<FechamentoDoc>(dono ? caminhoFechamentos(clinica.id) : null, 'mes', 'desc')

  return (
    <>
      <TituloPagina titulo="Relatórios" descricao="Fechamentos mensais consolidados da clínica." />
      {!dono ? (
        <Alerta tipo="info">Os relatórios financeiros são visíveis apenas para a responsável/o responsável pela clínica.</Alerta>
      ) : carregando ? (
        <Carregando />
      ) : fechamentos.length === 0 ? (
        <Cartao>
          <p className="text-sm text-slate-600">
            Nenhum mês fechado ainda. Cada mês é fechado automaticamente no dia {clinica.diaFechamento} do mês seguinte (ajustável em{' '}
            <Link to="/configuracoes" className="underline">Ajustes</Link>).
          </p>
        </Cartao>
      ) : (
        <Cartao className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Fechamentos mensais</caption>
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Mês</th>
                  <th className="px-3 py-3 text-right font-medium">Faturamento</th>
                  <th className="px-3 py-3 text-right font-medium">Recebido</th>
                  <th className="px-3 py-3 text-right font-medium">Despesas</th>
                  <th className="px-3 py-3 text-right font-medium">Saldo de caixa</th>
                  <th className="px-3 py-3 text-right font-medium">Comissões</th>
                  <th className="px-3 py-3" aria-label="Abrir" />
                </tr>
              </thead>
              <tbody>
                {fechamentos.map((f) => (
                  <tr key={f.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link to={`/financeiro?mes=${f.mes}`} className="flex items-center gap-2 font-medium first-letter:uppercase hover:underline">
                        <Lock className="size-3.5 text-slate-400" aria-hidden />
                        <span className="first-letter:uppercase">{nomeMes(f.mes)}/{f.mes.slice(0, 4)}</span>
                      </Link>
                      <div className="text-xs text-slate-500">
                        {f.fechadoEm ? `Fechado em ${f.fechadoEm.toDate().toLocaleDateString('pt-BR')}` : 'Fechado'}
                        {f.automatico ? ' · automático' : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.realizadoCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.recebidoCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.despesasCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.saldoCaixaCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.comissoesCentavos)}</td>
                    <td className="px-3 py-3 text-right">
                      <Link to={`/financeiro?mes=${f.mes}`} aria-label={`Abrir ${nomeMes(f.mes)}`} className="inline-flex text-slate-400 hover:text-slate-700">
                        <ChevronRight className="size-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}
      <div className="mt-6">
        <EmConstrucao fase="Fase 5" itens={['Relatório financeiro mensal em PDF', 'Relatório de avaliação e evolução em PDF (com a logo da clínica no plano Personalizado)']} />
      </div>
    </>
  )
}
