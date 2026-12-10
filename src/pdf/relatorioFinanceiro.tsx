// Relatório financeiro mensal (PDF).
import { Text, View } from '@react-pdf/renderer'
import type { Clinica } from '../clinica/tipos'
import { formatarReais } from '../domain/financeiro/dinheiro'
import { despesasFixasDoMes, type DespesaFixa } from '../domain/financeiro/despesasFixas'
import { resultadoDe, type RelatorioMensal, type ResumoFisio } from '../domain/financeiro/relatorioMensal'
import type { DespesaDoc, PacoteDoc, PagamentoComissaoDoc, PagamentoDoc } from '../financeiro/servicoFinanceiro'
import { t } from '../i18n'
import { formatarData, formatarMesAno } from '../lib/datas'
import { baixarPdf, estilos, LINHA, marcaDa, nomeArquivo, Relatorio, Secao, Tabela, TINTA_2 } from './base'

export interface DadosRelatorioFinanceiro {
  clinica: Clinica
  rel: RelatorioMensal
  nomeFisio: (uid: string) => string
  /** Data do fechamento já formatada; nulo = mês ainda aberto (prévia). */
  fechadoEm: string | null
  fechado: boolean
  /** Listas do mês (quando disponíveis na tela). */
  detalhes?: { fixas: DespesaFixa[]; variaveis: DespesaDoc[]; pacotes: PacoteDoc[]; pagamentos: PagamentoDoc[]; comissoesPagas?: PagamentoComissaoDoc[] }
}

const mesComMaiuscula = (mes: string) => {
  const s = formatarMesAno(mes)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export async function baixarRelatorioFinanceiro(d: DadosRelatorioFinanceiro) {
  const marca = await marcaDa(d.clinica)
  const p = t().pdf
  await baixarPdf(
    <Relatorio marca={marca} titulo={p.tituloFinanceiro} subtitulo={mesComMaiuscula(d.rel.mes)} confidencial>
      <ConteudoFinanceiro {...d} cor={marca.cor} />
    </Relatorio>,
    nomeArquivo(p.tituloFinanceiro, d.rel.mes),
  )
}

export function IndicadorPdf({ rotulo, valor, detalhe, cor }: { rotulo: string; valor: string; detalhe: string; cor?: string }) {
  return (
    <View style={{ width: '32%', borderWidth: 0.5, borderColor: LINHA, borderRadius: 4, padding: 8, marginBottom: 8, borderLeftWidth: cor ? 3 : 0.5, borderLeftColor: cor ?? LINHA }}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <Text style={{ fontSize: 13, fontWeight: 700, marginVertical: 2 }}>{valor}</Text>
      <Text style={estilos.pequeno}>{detalhe}</Text>
    </View>
  )
}

function ConteudoFinanceiro({ clinica, rel, nomeFisio, fechadoEm, fechado, detalhes, cor }: DadosRelatorioFinanceiro & { cor: string }) {
  const tt = t()
  const p = tt.pdf
  const f = tt.financeiro
  const c = tt.comissoes
  const r$ = formatarReais
  const categoria = (c: string) => tt.comum.categoriasDespesa[c] ?? c
  const totalFixas = rel.despesasFixasCentavos ?? 0
  const totalVariaveis = rel.despesasVariaveisCentavos ?? rel.despesasCentavos - totalFixas
  void clinica

  const fixasDoMes = detalhes ? despesasFixasDoMes(detalhes.fixas, rel.mes) : []
  const listaDespesas = detalhes
    ? [
        ...fixasDoMes.map((x) => ({ data: x.data, descricao: x.descricao, categoria: x.categoria, tipo: p.fixa, valor: x.valorCentavos })),
        ...detalhes.variaveis.map((x) => ({ data: x.data, descricao: x.descricao, categoria: x.categoria, tipo: p.variavel, valor: x.valorCentavos })),
      ].sort((a, b) => a.data.localeCompare(b.data))
    : []
  const soma = <T,>(l: T[], v: (x: T) => number) => l.reduce((s, x) => s + v(x), 0)

  return (
    <>
      <Text style={{ marginTop: 8, color: fechado ? TINTA_2 : '#9a5b00' }}>{fechado ? p.fechadoEm(fechadoEm ?? '') : p.previa}</Text>

      <Secao titulo={p.indicadores} cor={cor}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <IndicadorPdf rotulo={f.realizado} valor={r$(rel.realizadoCentavos)} detalhe={f.realizadoDetalhe(rel.sessoesRealizadas, rel.faltasCobradas)} cor={cor} />
          <IndicadorPdf rotulo={f.vendido} valor={r$(rel.vendidoCentavos)} detalhe={f.vendidoDetalhe} />
          <IndicadorPdf rotulo={f.aReceber} valor={r$(rel.aReceberCentavos)} detalhe={f.aReceberDetalhe} />
          <IndicadorPdf rotulo={f.recebido} valor={r$(rel.recebidoCentavos)} detalhe={f.recebidoDetalhe} />
          <IndicadorPdf rotulo={f.despesas} valor={r$(rel.despesasCentavos)} detalhe={f.despesasDetalhe(r$(totalFixas), r$(totalVariaveis))} />
          <IndicadorPdf rotulo={f.saldoCaixa} valor={r$(rel.saldoCaixaCentavos)} detalhe={f.saldoCaixaDetalhe} />
        </View>
      </Secao>

      <Secao titulo={c.resultado} cor={cor}>
        <Tabela<[string, number]>
          colunas={[
            { titulo: '', largura: 4, valor: (x) => x[0] },
            { titulo: p.colValor, largura: 2, direita: true, valor: (x) => r$(Math.abs(x[1])) },
          ]}
          linhas={[
            [c.linhaRealizado, rel.realizadoCentavos],
            [c.linhaComissoes, -rel.comissoesCentavos],
            [c.linhaDespesas, -rel.despesasCentavos],
          ]}
          total={[c.linhaResultado, r$(resultadoDe(rel))]}
        />
      </Secao>

      <Secao titulo={p.comissoes} cor={cor}>
        {rel.porFisio.length === 0 ? (
          <Text style={estilos.pequeno}>{f.semComissoes}</Text>
        ) : (
          <Tabela<ResumoFisio>
            colunas={[
              { titulo: f.colFisio, largura: 3, valor: (x) => nomeFisio(x.fisioId) },
              { titulo: f.colSessoes, largura: 1.2, direita: true, valor: (x) => String(x.sessoesRealizadas) },
              { titulo: f.colFaltas, largura: 1.4, direita: true, valor: (x) => String(x.faltasCobradas) },
              { titulo: f.colFaturado, largura: 2, direita: true, valor: (x) => r$(x.faturamentoCentavos) },
              { titulo: c.colGerada, largura: 2, direita: true, valor: (x) => r$(x.comissaoCentavos) },
              { titulo: c.colPaga, largura: 2, direita: true, valor: (x) => r$(x.comissaoPagaCentavos ?? 0) },
            ]}
            linhas={rel.porFisio}
            total={[p.total, String(rel.sessoesRealizadas), String(rel.faltasCobradas), r$(rel.realizadoCentavos), r$(rel.comissoesCentavos), r$(rel.comissoesPagasCentavos ?? 0)]}
          />
        )}
      </Secao>

      <Secao titulo={p.despesasCategoria} cor={cor}>
        {rel.despesasPorCategoria.length === 0 ? (
          <Text style={estilos.pequeno}>{p.nada}</Text>
        ) : (
          <Tabela
            colunas={[
              { titulo: p.colCategoria, largura: 4, valor: (x: { categoria: string; valorCentavos: number }) => categoria(x.categoria) },
              { titulo: p.colValor, largura: 2, direita: true, valor: (x) => r$(x.valorCentavos) },
              { titulo: '%', largura: 1, direita: true, valor: (x) => (rel.despesasCentavos ? `${Math.round((x.valorCentavos / rel.despesasCentavos) * 100)}%` : '—') },
            ]}
            linhas={rel.despesasPorCategoria}
            total={[p.total, r$(rel.despesasCentavos), '']}
          />
        )}
      </Secao>

      {detalhes && (
        <>
          <Secao titulo={p.despesasLista} cor={cor}>
            {listaDespesas.length === 0 ? (
              <Text style={estilos.pequeno}>{p.nada}</Text>
            ) : (
              <Tabela
                colunas={[
                  { titulo: p.colData, largura: 1.4, valor: (x: (typeof listaDespesas)[number]) => formatarData(x.data) },
                  { titulo: p.colDescricao, largura: 3, valor: (x) => x.descricao || categoria(x.categoria) },
                  { titulo: p.colCategoria, largura: 2.4, valor: (x) => categoria(x.categoria) },
                  { titulo: p.colTipo, largura: 1.2, valor: (x) => x.tipo },
                  { titulo: p.colValor, largura: 1.6, direita: true, valor: (x) => r$(x.valor) },
                ]}
                linhas={listaDespesas}
                total={[p.total, '', '', '', r$(soma(listaDespesas, (x) => x.valor))]}
              />
            )}
          </Secao>

          <Secao titulo={p.pacotesVendidos} cor={cor}>
            {detalhes.pacotes.length === 0 ? (
              <Text style={estilos.pequeno}>{p.nada}</Text>
            ) : (
              <Tabela<PacoteDoc>
                colunas={[
                  { titulo: p.colData, largura: 1.4, valor: (x) => formatarData(x.dataVenda) },
                  { titulo: p.colPaciente, largura: 3, valor: (x) => x.pacienteNome },
                  { titulo: p.colPacote, largura: 2.6, valor: (x) => x.descricao || '—' },
                  { titulo: p.colSessoesPacote, largura: 1, direita: true, valor: (x) => String(x.qtdSessoes) },
                  { titulo: p.colValor, largura: 1.6, direita: true, valor: (x) => r$(x.valorTotalCentavos) },
                ]}
                linhas={[...detalhes.pacotes].sort((a, b) => a.dataVenda.localeCompare(b.dataVenda))}
                total={[p.total, '', '', '', r$(soma(detalhes.pacotes, (x) => x.valorTotalCentavos))]}
              />
            )}
          </Secao>

          {!!detalhes.comissoesPagas?.length && (
            <Secao titulo={c.pagasNoMes} cor={cor}>
              <Tabela<PagamentoComissaoDoc>
                colunas={[
                  { titulo: p.colData, largura: 1.4, valor: (x) => formatarData(x.data) },
                  { titulo: c.fisio, largura: 3, valor: (x) => nomeFisio(x.fisioId) },
                  { titulo: p.colDescricao, largura: 3, valor: (x) => x.obs || '—' },
                  { titulo: p.colValor, largura: 1.6, direita: true, valor: (x) => r$(x.valorCentavos) },
                ]}
                linhas={[...detalhes.comissoesPagas].sort((a, b) => a.data.localeCompare(b.data))}
                total={[p.total, '', '', r$(soma(detalhes.comissoesPagas, (x) => x.valorCentavos))]}
              />
            </Secao>
          )}

          <Secao titulo={p.recebimentos} cor={cor}>
            {detalhes.pagamentos.length === 0 ? (
              <Text style={estilos.pequeno}>{p.nada}</Text>
            ) : (
              <Tabela<PagamentoDoc>
                colunas={[
                  { titulo: p.colData, largura: 1.4, valor: (x) => formatarData(x.data) },
                  { titulo: p.colPaciente, largura: 3.6, valor: (x) => x.pacienteNome },
                  { titulo: p.colForma, largura: 2.4, valor: (x) => tt.comum.formas[x.forma] ?? x.forma },
                  { titulo: p.colValor, largura: 1.6, direita: true, valor: (x) => r$(x.valorCentavos) },
                ]}
                linhas={[...detalhes.pagamentos].sort((a, b) => a.data.localeCompare(b.data))}
                total={[p.total, '', '', r$(soma(detalhes.pagamentos, (x) => x.valorCentavos))]}
              />
            )}
          </Secao>
        </>
      )}
    </>
  )
}
