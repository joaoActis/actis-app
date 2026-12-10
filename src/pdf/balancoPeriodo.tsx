// Balanço financeiro de um período (trimestre, semestre ou ano) em PDF.
import { Text, View } from '@react-pdf/renderer'
import type { Clinica } from '../clinica/tipos'
import type { BalancoPeriodo, MesDoBalanco } from '../domain/financeiro/balancoPeriodo'
import { formatarReais } from '../domain/financeiro/dinheiro'
import { resultadoDe, type ResumoFisio } from '../domain/financeiro/relatorioMensal'
import { t } from '../i18n'
import { formatarMesAno } from '../lib/datas'
import { baixarPdf, estilos, marcaDa, nomeArquivo, Relatorio, Secao, Tabela, TINTA_2 } from './base'
import { IndicadorPdf } from './relatorioFinanceiro'

export interface DadosBalancoPdf {
  clinica: Clinica
  /** Nome do período já escrito ("4º trimestre de 2026"). */
  titulo: string
  /** Chave do período, para o nome do arquivo (2026-T4). */
  chave: string
  balanco: BalancoPeriodo
  nomeFisio: (uid: string) => string
}

const comMaiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export async function baixarBalancoPeriodo(d: DadosBalancoPdf) {
  const marca = await marcaDa(d.clinica)
  const b = t().balanco
  await baixarPdf(
    <Relatorio marca={marca} titulo={b.tituloPdf} subtitulo={d.titulo} confidencial>
      <Conteudo {...d} cor={marca.cor} />
    </Relatorio>,
    nomeArquivo(b.tituloPdf, d.chave),
  )
}

function Conteudo({ balanco, nomeFisio, cor }: DadosBalancoPdf & { cor: string }) {
  const tt = t()
  const b = tt.balanco
  const f = tt.financeiro
  const p = tt.pdf
  const c = tt.comissoes
  const r$ = formatarReais
  const tot = balanco.total
  const abertos = balanco.mesesContados - balanco.mesesFechados
  const categoria = (c: string) => tt.comum.categoriasDespesa[c] ?? c

  return (
    <>
      <Text style={{ marginTop: 8, color: abertos ? '#9a5b00' : TINTA_2 }}>{abertos ? b.previaPdf(abertos) : b.todosFechadosPdf}</Text>
      {balanco.meses.some((m) => !m.rel) && <Text style={[estilos.pequeno, { marginTop: 2 }]}>{b.futurosFora}</Text>}

      <Secao titulo={b.resumoPdf} cor={cor}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <IndicadorPdf rotulo={f.realizado} valor={r$(tot.realizadoCentavos)} detalhe={b.realizadoDetalhe(tot.sessoesRealizadas, tot.faltasCobradas)} cor={cor} />
          <IndicadorPdf rotulo={b.vendidoRotulo} valor={r$(tot.vendidoCentavos)} detalhe={f.vendidoDetalhe} />
          <IndicadorPdf rotulo={f.aReceber} valor={r$(tot.aReceberCentavos)} detalhe={b.aReceberDetalhe} />
          <IndicadorPdf rotulo={f.recebido} valor={r$(tot.recebidoCentavos)} detalhe={b.recebidoDetalhe} />
          <IndicadorPdf rotulo={f.despesas} valor={r$(tot.despesasCentavos)} detalhe={f.despesasDetalhe(r$(tot.despesasFixasCentavos), r$(tot.despesasVariaveisCentavos))} />
          <IndicadorPdf rotulo={f.saldoCaixa} valor={r$(tot.saldoCaixaCentavos)} detalhe={f.saldoCaixaDetalhe} />
        </View>
      </Secao>

      <Secao titulo={c.resultado} cor={cor}>
        <Tabela<[string, number]>
          colunas={[
            { titulo: '', largura: 4, valor: (x) => x[0] },
            { titulo: p.colValor, largura: 2, direita: true, valor: (x) => r$(Math.abs(x[1])) },
          ]}
          linhas={[
            [c.linhaRealizado, tot.realizadoCentavos],
            [c.linhaComissoes, -tot.comissoesCentavos],
            [c.linhaDespesas, -tot.despesasCentavos],
          ]}
          total={[c.linhaResultado, r$(resultadoDe(tot))]}
        />
      </Secao>

      <Secao titulo={b.mesAMes} cor={cor}>
        <Tabela<MesDoBalanco>
          colunas={[
            { titulo: b.colMes, largura: 2, valor: (m) => comMaiuscula(formatarMesAno(m.mes)) },
            { titulo: b.colSituacao, largura: 1.2, valor: (m) => (!m.rel ? b.futuro : m.fechado ? b.fechado : b.aberto) },
            { titulo: b.realizado, largura: 1.6, direita: true, valor: (m) => (m.rel ? r$(m.rel.realizadoCentavos) : '—') },
            { titulo: b.vendido, largura: 1.6, direita: true, valor: (m) => (m.rel ? r$(m.rel.vendidoCentavos) : '—') },
            { titulo: b.recebido, largura: 1.6, direita: true, valor: (m) => (m.rel ? r$(m.rel.recebidoCentavos) : '—') },
            { titulo: b.despesas, largura: 1.6, direita: true, valor: (m) => (m.rel ? r$(m.rel.despesasCentavos) : '—') },
            { titulo: b.saldo, largura: 1.6, direita: true, valor: (m) => (m.rel ? r$(m.rel.saldoCaixaCentavos) : '—') },
            { titulo: c.colResultado, largura: 1.6, direita: true, valor: (m) => (m.rel ? r$(resultadoDe(m.rel)) : '—') },
          ]}
          linhas={balanco.meses}
          total={[b.total, '', r$(tot.realizadoCentavos), r$(tot.vendidoCentavos), r$(tot.recebidoCentavos), r$(tot.despesasCentavos), r$(tot.saldoCaixaCentavos), r$(resultadoDe(tot))]}
        />
      </Secao>

      <Secao titulo={b.comissoes} cor={cor}>
        {tot.porFisio.length === 0 ? (
          <Text style={estilos.pequeno}>{b.semComissoes}</Text>
        ) : (
          <Tabela<ResumoFisio>
            colunas={[
              { titulo: f.colFisio, largura: 3, valor: (x) => nomeFisio(x.fisioId) },
              { titulo: f.colSessoes, largura: 1.2, direita: true, valor: (x) => String(x.sessoesRealizadas) },
              { titulo: f.colFaltas, largura: 1.4, direita: true, valor: (x) => String(x.faltasCobradas) },
              { titulo: f.colFaturado, largura: 2, direita: true, valor: (x) => r$(x.faturamentoCentavos) },
              { titulo: f.colComissao, largura: 2, direita: true, valor: (x) => r$(x.comissaoCentavos) },
              { titulo: c.colPagaPeriodo, largura: 2, direita: true, valor: (x) => r$(x.comissaoPagaCentavos ?? 0) },
            ]}
            linhas={tot.porFisio}
            total={[p.total, String(tot.sessoesRealizadas), String(tot.faltasCobradas), r$(tot.realizadoCentavos), r$(tot.comissoesCentavos), r$(tot.comissoesPagasCentavos ?? 0)]}
          />
        )}
      </Secao>

      <Secao titulo={b.despesasCategoria} cor={cor}>
        {tot.despesasPorCategoria.length === 0 ? (
          <Text style={estilos.pequeno}>{b.semDespesas}</Text>
        ) : (
          <Tabela
            colunas={[
              { titulo: p.colCategoria, largura: 4, valor: (x: { categoria: string; valorCentavos: number }) => categoria(x.categoria) },
              { titulo: p.colValor, largura: 2, direita: true, valor: (x) => r$(x.valorCentavos) },
              { titulo: '%', largura: 1, direita: true, valor: (x) => (tot.despesasCentavos ? `${Math.round((x.valorCentavos / tot.despesasCentavos) * 100)}%` : '—') },
            ]}
            linhas={tot.despesasPorCategoria}
            total={[p.total, r$(tot.despesasCentavos), '']}
          />
        )}
      </Secao>
    </>
  )
}
