import { ChevronRight, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useClinica } from '../clinica/ClinicaProvider'
import type { Membro } from '../clinica/tipos'
import { BotaoPdf } from '../components/BotaoPdf'
import { Alerta, Carregando } from '../components/form'
import { Cartao, TituloPagina } from '../components/ui'
import { resultadoDe } from '../domain/financeiro/relatorioMensal'
import { formatarReais } from '../domain/financeiro/dinheiro'
import { caminhoFechamentos, type FechamentoDoc } from '../financeiro/servicoFinanceiro'
import { localeAtual, useT } from '../i18n'
import { formatarMesAno } from '../lib/datas'
import { useColecao } from '../lib/useFirestore'

export function Relatorios() {
  const { clinica, membro } = useClinica()
  const t = useT()
  const r = t.paginas.relatorios
  const dono = membro.papel === 'dono'
  const { dados: fechamentos, carregando } = useColecao<FechamentoDoc>(dono ? caminhoFechamentos(clinica.id) : null, 'mes', 'desc')
  const { dados: membros } = useColecao<Membro & { id: string }>(dono ? `clinicas/${clinica.id}/membros` : null, 'nome')
  const nomeFisio = (uid: string) => membros.find((m) => m.id === uid)?.nome ?? t.comum.fisio
  const dataFechamento = (f: FechamentoDoc) => (f.fechadoEm ? f.fechadoEm.toDate().toLocaleDateString(localeAtual()) : null)

  return (
    <>
      <TituloPagina titulo={t.comum.nav.relatorios} descricao={r.descricao} />
      {!dono ? (
        <Alerta tipo="info">{r.soDono}</Alerta>
      ) : carregando ? (
        <Carregando />
      ) : fechamentos.length === 0 ? (
        <Cartao>
          <p className="text-sm text-slate-600">
            {r.nenhumFechado(clinica.diaFechamento)}
            <Link to="/configuracoes" className="underline">{t.comum.nav.ajustes}</Link>).
          </p>
        </Cartao>
      ) : (
        <Cartao className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{r.fechamentosMensais}</caption>
              <thead className="text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{r.mes}</th>
                  <th className="px-3 py-3 text-right font-medium">{r.faturamento}</th>
                  <th className="px-3 py-3 text-right font-medium">{r.recebido}</th>
                  <th className="px-3 py-3 text-right font-medium">{r.despesas}</th>
                  <th className="px-3 py-3 text-right font-medium">{r.saldoCaixa}</th>
                  <th className="px-3 py-3 text-right font-medium">{r.comissoes}</th>
                  <th className="px-3 py-3 text-right font-medium">{t.comissoes.colResultado}</th>
                  <th className="px-3 py-3" aria-label={r.abrir} />
                </tr>
              </thead>
              <tbody>
                {fechamentos.map((f) => (
                  <tr key={f.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link to={`/financeiro?mes=${f.mes}`} className="flex items-center gap-2 font-medium hover:underline">
                        <Lock className="size-3.5 text-slate-400" aria-hidden />
                        <span className="first-letter:uppercase">{formatarMesAno(f.mes)}</span>
                      </Link>
                      <div className="text-xs text-slate-500">
                        {dataFechamento(f) ? r.fechadoEm(dataFechamento(f)!) : r.fechado}
                        {f.automatico ? r.automatico : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.realizadoCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.recebidoCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.despesasCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.saldoCaixaCentavos)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatarReais(f.resumo.comissoesCentavos)}</td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums">{formatarReais(resultadoDe(f.resumo))}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end">
                        <BotaoPdf
                          icone
                          rotulo={`${t.pdf.baixarPdf} · ${formatarMesAno(f.mes)}`}
                          gerar={async () => {
                            const { baixarRelatorioFinanceiro } = await import('../pdf/relatorioFinanceiro')
                            await baixarRelatorioFinanceiro({ clinica, rel: f.resumo, nomeFisio, fechado: true, fechadoEm: dataFechamento(f) })
                          }}
                        />
                        <Link to={`/financeiro?mes=${f.mes}`} aria-label={r.abrirMes(formatarMesAno(f.mes))} className="inline-flex p-2 text-slate-400 hover:text-slate-700">
                          <ChevronRight className="size-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}
    </>
  )
}
