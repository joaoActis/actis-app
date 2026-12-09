// Relatório de avaliação e evolução do paciente (PDF).
import { Circle, Polyline, Rect, Svg, Text, View } from '@react-pdf/renderer'
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { caminhoPlanejamento, caminhoSessoes } from '../agenda/servicoAgenda'
import { carregarBiblioteca } from '../biblioteca/servicoBiblioteca'
import type { Clinica } from '../clinica/tipos'
import { cargaDaSessao, sessaoRealizada } from '../domain/agenda/calculos'
import type { Planejamento, SessaoAgenda } from '../domain/agenda/tipos'
import { classificacaoImc, diferencaDoTeste, ehComparativo, foraDaFaixa, idadeEm, imc, LIMITE_ASSIMETRIA_PCT, serieDoTeste, testesComHistorico, type PontoEvolucao } from '../domain/avaliacao/calculos'
import { referenciasDo } from '../domain/avaliacao/biblioteca'
import { examesPreenchidos } from '../domain/avaliacao/modelos'
import type { Avaliacao, DefinicaoTeste, ExameComplementar, ResultadoTeste } from '../domain/avaliacao/tipos'
import { t } from '../i18n'
import { dataCurta, formatarData, hoje } from '../lib/datas'
import { db } from '../lib/firebase'
import type { Paciente } from '../pacientes/tipos'
import { CATEGORIAS, corEscala, formatarNumero as num, nomeCategoria, nomeTeste, nomeUnidade, nomeValor, rotulosDosValores } from '../pages/avaliacoes/rotulos'
import { Assinatura, baixarPdf, Campos, COR_D, COR_E, estilos, VERDE, LINHA, limpar, marcaDa, nomeArquivo, Paragrafo, Relatorio, Secao, Tabela, TINTA_2, VERMELHO, type Coluna } from './base'

export interface DadosRelatorioPaciente {
  clinica: Clinica
  paciente: Paciente
  /** Todas as avaliações do paciente (qualquer ordem). */
  avaliacoes: Avaliacao[]
  /** Avaliação em foco; padrão: a mais recente. */
  avaliacaoId?: string
  responsavel: string
  /** Registro profissional de quem gerou o relatório (ex.: CREFITO). */
  registroResponsavel?: string
}

const MAX_SESSOES = 12

/** Agrupa de dois em dois (gráficos lado a lado). */
function pares<T>(lista: T[]): T[][] {
  const saida: T[][] = []
  for (let i = 0; i < lista.length; i += 2) saida.push(lista.slice(i, i + 2))
  return saida
}

export async function baixarRelatorioPaciente(d: DadosRelatorioPaciente) {
  const [marca, sessoesSnap, planSnap, biblioteca] = await Promise.all([
    marcaDa(d.clinica),
    getDocs(query(collection(db, caminhoSessoes(d.clinica.id)), where('pacienteId', '==', d.paciente.id))),
    getDoc(doc(db, caminhoPlanejamento(d.clinica.id, d.paciente.id))),
    carregarBiblioteca(d.clinica.id).catch(() => [] as DefinicaoTeste[]),
  ])
  const sessoes = sessoesSnap.docs.map((s) => ({ id: s.id, ...s.data() }) as SessaoAgenda)
  const planejamento = planSnap.exists() ? (planSnap.data() as Planejamento) : null

  const ordenadas = [...d.avaliacoes].sort((a, b) => a.data.localeCompare(b.data))
  const foco = ordenadas.find((a) => a.id === d.avaliacaoId) ?? ordenadas[ordenadas.length - 1]
  const p = t().pdf

  await baixarPdf(
    <Relatorio marca={marca} titulo={p.tituloPaciente} subtitulo={`${limpar(d.paciente.nome)}\n${foco ? `${p.avaliacao}: ${formatarData(foco.data)}` : ''}`} confidencial>
      <ConteudoPaciente {...d} cor={marca.cor} foco={foco} ordenadas={ordenadas} sessoes={sessoes} planejamento={planejamento} biblioteca={biblioteca} />
    </Relatorio>,
    nomeArquivo(p.tituloPaciente, d.paciente.nome, foco?.data ?? ''),
  )
}

function ConteudoPaciente({
  paciente,
  responsavel,
  registroResponsavel,
  cor,
  foco,
  ordenadas,
  sessoes,
  planejamento,
  biblioteca,
}: DadosRelatorioPaciente & { cor: string; foco?: Avaliacao; ordenadas: Avaliacao[]; sessoes: SessaoAgenda[]; planejamento: Planejamento | null; biblioteca: DefinicaoTeste[] }) {
  const tt = t()
  const p = tt.pdf
  const av = tt.avaliacao
  const pa = tt.pacientes
  const dom = (v: string) => (v ? (pa.dominancias[v] ?? v) : '')
  const dataRef = foco?.data
  const anterior = foco ? [...ordenadas].reverse().find((a) => a.data < foco.data) : undefined
  const ate = ordenadas.filter((a) => !dataRef || a.data <= dataRef)
  const graficos = testesComHistorico(ate)
    .map((teste) => ({ teste, serie: serieDoTeste(ate, teste.testeId) }))
    .filter((g) => g.serie.length >= 2)
  const valorImc = foco ? imc(foco.pesoKg, foco.alturaCm) : null

  return (
    <>
      <Secao titulo={p.paciente} cor={cor}>
        <Campos
          itens={[
            [pa.nomeCompleto, paciente.nome],
            [p.idade, paciente.nascimento ? pa.anos(idadeEm(paciente.nascimento, dataRef ?? hoje())) : null],
            [pa.sexo, paciente.sexo ? (pa.sexos[paciente.sexo] ?? paciente.sexo) : null],
            [pa.ocupacao, paciente.ocupacao],
            [pa.domMMSS, dom(paciente.domMMSS)],
            [pa.domMMII, dom(paciente.domMMII)],
            [p.avaliacao, foco ? `${formatarData(foco.data)} · ${foco.tipo === 'inicial' ? pa.avaliacaoInicial : pa.reavaliacao}` : pa.nenhumaAvaliacao],
          ]}
        />
      </Secao>

      {foco && (
        <>
          <Secao titulo={p.anamnese} cor={cor}>
            {foco.anamnese.queixaPrincipal?.trim() && <Paragrafo rotulo={av.queixaPrincipal} texto={foco.anamnese.queixaPrincipal} />}
            {foco.anamnese.queixasSecundarias?.trim() && <Paragrafo rotulo={av.queixasSecundarias} texto={foco.anamnese.queixasSecundarias} />}
            {foco.anamnese.historicoQueixa?.trim() && <Paragrafo rotulo={av.historicoQueixa} texto={foco.anamnese.historicoQueixa} />}
            {foco.anamnese.historicoLesoes?.trim() && <Paragrafo rotulo={av.historicoLesoes} texto={foco.anamnese.historicoLesoes} />}
            <Campos
              itens={[
                [av.medicamentos, foco.anamnese.medicamentos],
                [av.comorbidades, foco.anamnese.comorbidades],
                [av.alimentacao, foco.anamnese.alimentacao],
                [av.habitos, foco.anamnese.habitos && nomeValor(foco.anamnese.habitos)],
                [av.estresse, foco.anamnese.estresse && nomeValor(foco.anamnese.estresse)],
                [av.ansiedade, foco.anamnese.ansiedade && nomeValor(foco.anamnese.ansiedade)],
                [av.sonoQualidade, foco.anamnese.sonoQualidade],
                [av.sonoHoras, foco.anamnese.sonoHoras],
                [av.sonoAcorda, foco.anamnese.sonoAcorda && nomeValor(foco.anamnese.sonoAcorda)],
              ]}
            />
            {foco.anamnese.expectativas?.trim() && <Paragrafo rotulo={av.expectativas} texto={foco.anamnese.expectativas} />}
          </Secao>

          {(foco.esporte.modalidade || foco.esporte.status || foco.esporte.volume || foco.esporte.obs) && (
            <Secao titulo={p.esporte} cor={cor}>
              <Campos
                itens={[
                  [av.modalidade, foco.esporte.modalidade],
                  [av.inicioPratica, foco.esporte.inicio],
                  [av.statusAtual, foco.esporte.status && nomeValor(foco.esporte.status)],
                  [av.volume, foco.esporte.volume],
                ]}
                colunas={4}
              />
              {foco.esporte.obs?.trim() && <Paragrafo rotulo={av.observacoes} texto={foco.esporte.obs} />}
            </Secao>
          )}

          {(foco.exameFisico || foco.pesoKg || foco.alturaCm) && (
            <Secao titulo={p.exameFisico} cor={cor}>
              {foco.exameFisico?.trim() && <Paragrafo rotulo={av.inspecao} texto={foco.exameFisico} />}
              <Campos
                itens={[
                  [av.peso, foco.pesoKg != null ? `${num(foco.pesoKg)} kg` : null],
                  [av.altura, foco.alturaCm != null ? `${num(foco.alturaCm)} cm` : null],
                  [p.imc, valorImc ? `${num(valorImc)} · ${classificacaoImc(valorImc)}` : null],
                ]}
              />
            </Secao>
          )}

          {CATEGORIAS.map((cat, n) => {
            const daCategoria = foco.testes.filter((x) => x.categoria === cat)
            if (!daCategoria.length) return null
            const primeira = CATEGORIAS.findIndex((c) => foco.testes.some((x) => x.categoria === c)) === n
            return (
              <Secao key={cat} titulo={nomeCategoria(cat)} cor={cor}>
                {primeira && anterior && <Text style={[estilos.pequeno, { marginBottom: 4 }]}>{p.testesNota(formatarData(anterior.data))}</Text>}
                <TabelasTestes testes={daCategoria} anterior={anterior} biblioteca={biblioteca} />
              </Secao>
            )
          })}

          {examesPreenchidos(foco.examesComplementares).length > 0 && (
            <Secao titulo={av.exames} cor={cor}>
              <Tabela
                colunas={[
                  { titulo: av.exame, largura: 3, valor: (x: ExameComplementar) => x.tipo || '—' },
                  { titulo: p.colData, largura: 1.3, valor: (x) => (x.data ? formatarData(x.data) : '—') },
                  { titulo: av.resultadoLaudo, largura: 6, valor: (x) => x.resultado || '—' },
                ]}
                linhas={examesPreenchidos(foco.examesComplementares)}
              />
            </Secao>
          )}

          {(foco.diagnostico?.trim() || foco.sugestoes?.trim()) && (
            <Secao titulo={av.diagnosticoTitulo} cor={cor}>
              {foco.diagnostico?.trim() && <Paragrafo rotulo={av.diagnostico} texto={foco.diagnostico} />}
              {foco.sugestoes?.trim() && <Paragrafo rotulo={av.sugestoes} texto={foco.sugestoes} />}
            </Secao>
          )}
        </>
      )}

      {graficos.length > 0 && (
        <Secao titulo={p.evolucao} cor={cor}>
          {/* Legenda + primeira linha de gráficos num bloco só: o título nunca fica sozinho no fim da página. */}
          {pares(graficos).map((linha, n) => (
            <View key={n} wrap={false}>
              {n === 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Legenda />
                  <Text style={[estilos.pequeno, { marginLeft: 10 }]}>{p.evolucaoNota(LIMITE_ASSIMETRIA_PCT)}</Text>
                </View>
              )}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {linha.map((g) => (
                  <GraficoTeste key={g.teste.testeId} teste={g.teste} serie={g.serie} />
                ))}
              </View>
            </View>
          ))}
        </Secao>
      )}

      <SessoesDor sessoes={sessoes} cor={cor} />

      {planejamento && (planejamento.metaCurto || planejamento.metaMedio || planejamento.metaLongo || planejamento.fases?.length > 0) && (
        <Secao titulo={p.planejamento} cor={cor}>
          {planejamento.metaCurto?.trim() && <Paragrafo rotulo={pa.curto} texto={planejamento.metaCurto} />}
          {planejamento.metaMedio?.trim() && <Paragrafo rotulo={pa.medio} texto={planejamento.metaMedio} />}
          {planejamento.metaLongo?.trim() && <Paragrafo rotulo={pa.longo} texto={planejamento.metaLongo} />}
          {planejamento.fases?.length > 0 && (
            <View style={{ marginTop: 4 }}>
              <Text style={[estilos.rotulo, { marginBottom: 2 }]}>{p.fases}</Text>
              <Tabela
                colunas={[
                  { titulo: '#', largura: 0.4, valor: (x: { i: number }) => String(x.i + 1) },
                  { titulo: pa.fase(0).replace(/\s*0$/, ''), largura: 3, valor: (x) => planejamento.fases[x.i].nome },
                  { titulo: `${pa.inicio} / ${pa.fim}`, largura: 2.2, valor: (x) => pa.intervalo(formatarData(planejamento.fases[x.i].inicio), formatarData(planejamento.fases[x.i].fim)) },
                  { titulo: pa.objetivos, largura: 5, valor: (x) => planejamento.fases[x.i].objetivos || '—' },
                ]}
                linhas={planejamento.fases.map((_, i) => ({ i }))}
              />
            </View>
          )}
        </Secao>
      )}

      <Assinatura nome={responsavel} registro={registroResponsavel} />
    </>
  )
}

function ValorComAnterior({ atual, antes, unidade }: { atual: number | null | undefined; antes?: number | null; unidade?: string }) {
  return (
    <Text style={{ textAlign: 'right' }}>
      {atual == null ? '—' : `${num(atual)}${unidade ? ` ${unidade}` : ''}`}
      {antes != null && <Text style={{ color: TINTA_2 }}>{` (${num(antes)})`}</Text>}
    </Text>
  )
}

/** Selo colorido da escala por lado (ex.: queda pélvica). */
function SeloEscala({ teste, valor }: { teste: ResultadoTeste; valor?: string | null }) {
  if (!teste.escalaLado || !valor) return null
  const cor = corEscala(teste.escalaLado.opcoes, valor)
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 2 }}>
      <Text style={{ fontSize: 6.5, paddingHorizontal: 3, paddingVertical: 1, borderRadius: 2, backgroundColor: cor?.fundo, color: cor?.texto }}>
        {limpar(`${nomeValor(teste.escalaLado.rotulo)}: ${nomeValor(valor)}`)}
      </Text>
    </View>
  )
}

/** Déficit (ou diferença %) com a cor do status: vermelho fora da faixa; verde quando o teste tem faixa própria e está dentro. */
function CelulaDiferenca({ teste }: { teste: ResultadoTeste }) {
  const a = diferencaDoTeste(teste)
  const cor = a?.alerta ? VERMELHO : a && teste.faixaOkPct ? VERDE : undefined
  return <Text style={{ textAlign: 'right', color: cor, fontWeight: cor ? 700 : 400 }}>{a ? `${num(a.deficitPct)}%` : '—'}</Text>
}

/** Nome do teste com valor de referência e faixa de risco embaixo (só os preenchidos). */
function NomeComReferencia({ nome, refs }: { nome: string; refs: { referencia: string; faixaRisco: string } }) {
  const av = t().avaliacao
  return (
    <View>
      <Text>{limpar(nome)}</Text>
      {refs.referencia && <Text style={{ fontSize: 7, color: TINTA_2, marginTop: 1 }}>{limpar(`${av.refCurta} ${refs.referencia}`)}</Text>}
      {refs.faixaRisco && <Text style={{ fontSize: 7, color: TINTA_2, marginTop: 1 }}>{limpar(`${av.faixaRisco}: ${refs.faixaRisco}`)}</Text>}
    </View>
  )
}

function TabelasTestes({ testes, anterior, biblioteca }: { testes: ResultadoTeste[]; anterior?: Avaliacao; biblioteca: DefinicaoTeste[] }) {
  const p = t().pdf
  const av = t().avaliacao
  const ant = (id: string) => anterior?.testes.find((x) => x.testeId === id)
  const bilaterais = testes.filter((x) => x.tipo === 'bilateral' && !ehComparativo(x))
  // Testes com dois campos próprios (ex.: CMJ × SJ): uma tabela por par de campos.
  const comparativos = testes.filter((x) => x.tipo === 'bilateral' && ehComparativo(x))
  const paresCampos = [...new Set(comparativos.map((x) => JSON.stringify(x.campos)))]
  const unicos = testes.filter((x) => x.tipo === 'unico')
  const qualitativos = testes.filter((x) => x.tipo === 'qualitativo')
  const nomeComUnidade = (x: ResultadoTeste) => <NomeComReferencia nome={`${nomeTeste(x)}${x.unidade ? ` (${limpar(nomeUnidade(x.unidade))})` : ''}`} refs={referenciasDo(x, biblioteca)} />

  const colBilateral: Coluna<ResultadoTeste>[] = [
    { titulo: p.colTeste, largura: 4, valor: nomeComUnidade },
    {
      titulo: av.direito,
      largura: 1.6,
      direita: true,
      valor: (x) => (
        <View>
          <ValorComAnterior atual={x.d} antes={ant(x.testeId)?.d} />
          <SeloEscala teste={x} valor={x.escalaD} />
        </View>
      ),
    },
    {
      titulo: av.esquerdo,
      largura: 1.6,
      direita: true,
      valor: (x) => (
        <View>
          <ValorComAnterior atual={x.e} antes={ant(x.testeId)?.e} />
          <SeloEscala teste={x} valor={x.escalaE} />
        </View>
      ),
    },
    { titulo: p.colDeficit, largura: 1.2, direita: true, valor: (x) => <CelulaDiferenca teste={x} /> },
    { titulo: p.colObs, largura: 3, valor: (x) => x.obs || '' },
  ]
  const colComparativo = (campos: [string, string]): Coluna<ResultadoTeste>[] => {
    const [r1, r2] = rotulosDosValores({ campos })
    return [
      { titulo: p.colTeste, largura: 4, valor: nomeComUnidade },
      { titulo: limpar(r1), largura: 1.6, direita: true, valor: (x) => <ValorComAnterior atual={x.d} antes={ant(x.testeId)?.d} /> },
      { titulo: limpar(r2), largura: 1.6, direita: true, valor: (x) => <ValorComAnterior atual={x.e} antes={ant(x.testeId)?.e} /> },
      { titulo: av.diferencaPct, largura: 1.2, direita: true, valor: (x) => <CelulaDiferenca teste={x} /> },
      { titulo: p.colObs, largura: 3, valor: (x) => x.obs || '' },
    ]
  }
  const colUnico: Coluna<ResultadoTeste>[] = [
    { titulo: p.colTeste, largura: 4, valor: nomeComUnidade },
    { titulo: p.colResultado, largura: 2, direita: true, valor: (x) => <ValorComAnterior atual={x.valor} antes={ant(x.testeId)?.valor} /> },
    { titulo: p.colObs, largura: 4.4, valor: (x) => x.obs || '' },
  ]
  const qual = (r?: string | null, dor?: number | null) => [r ? nomeValor(r) : '—', dor != null ? p.dor(num(dor)) : ''].filter(Boolean).join(' · ')
  const colQualitativo: Coluna<ResultadoTeste>[] = [
    { titulo: p.colTeste, largura: 4, valor: (x) => <NomeComReferencia nome={nomeTeste(x)} refs={referenciasDo(x, biblioteca)} /> },
    { titulo: av.direito, largura: 2.2, valor: (x) => qual(x.resultadoD, x.dorD) },
    { titulo: av.esquerdo, largura: 2.2, valor: (x) => qual(x.resultadoE, x.dorE) },
    { titulo: p.colObs, largura: 2, valor: (x) => x.obs || '' },
  ]
  return (
    <View>
      {bilaterais.length > 0 && <Tabela colunas={colBilateral} linhas={bilaterais} />}
      {paresCampos.map((par, i) => (
        <View key={par} style={{ marginTop: bilaterais.length || i ? 10 : 0 }}>
          <Tabela colunas={colComparativo(JSON.parse(par))} linhas={comparativos.filter((x) => JSON.stringify(x.campos) === par)} />
        </View>
      ))}
      {unicos.length > 0 && <View style={{ marginTop: bilaterais.length + comparativos.length ? 10 : 0 }}><Tabela colunas={colUnico} linhas={unicos} /></View>}
      {qualitativos.length > 0 && <View style={{ marginTop: bilaterais.length + comparativos.length + unicos.length ? 10 : 0 }}><Tabela colunas={colQualitativo} linhas={qualitativos} /></View>}
    </View>
  )
}

// Pode ocupar mais de uma página: a seção não tenta mantê-la inteira junto do título.
TabelasTestes.quebravel = true

function Legenda() {
  const av = t().avaliacao
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Svg width={8} height={8}><Circle cx={4} cy={4} r={3} fill={COR_D} /></Svg>
      <Text style={[estilos.pequeno, { marginLeft: 3, marginRight: 8 }]}>{av.direito}</Text>
      <Svg width={8} height={8}><Rect x={1} y={1} width={6} height={6} fill={COR_E} /></Svg>
      <Text style={[estilos.pequeno, { marginLeft: 3 }]}>{av.esquerdo}</Text>
    </View>
  )
}

// ── Gráfico de evolução de um teste (linhas D e E, ou uma linha para resultado único) ──
const CARTAO = 250
const G = { largura: CARTAO - 14, altura: 96, esq: 28, dir: 8, topo: 6, base: 14 }

function GraficoTeste({ teste, serie }: { teste: ResultadoTeste; serie: PontoEvolucao[] }) {
  const p = t().pdf
  const bilateral = teste.tipo === 'bilateral'
  const valores = serie.flatMap((s) => (bilateral ? [s.d, s.e] : [s.valor])).filter((v): v is number => v != null)
  let min = Math.min(...valores)
  let max = Math.max(...valores)
  if (min === max) {
    min -= 1
    max += 1
  }
  const folga = (max - min) * 0.12
  const areaL = G.largura - G.esq - G.dir
  const areaA = G.altura - G.topo - G.base
  const x = (i: number) => G.esq + 6 + (serie.length === 1 ? (areaL - 12) / 2 : (i * (areaL - 12)) / (serie.length - 1))
  const y = (v: number) => G.topo + areaA - ((v - (min - folga)) / (max - min + 2 * folga)) * areaA
  const linha = (campo: 'd' | 'e' | 'valor') =>
    serie
      .map((s, i) => (s[campo] != null ? `${x(i).toFixed(1)},${y(s[campo]!).toFixed(1)}` : null))
      .filter(Boolean)
      .join(' ')
  const marcas = [max, (max + min) / 2, min]
  const rotulosX = serie.length <= 6 ? serie.map((_, i) => i) : [0, Math.floor((serie.length - 1) / 2), serie.length - 1]
  const ultimo = serie[serie.length - 1]
  const unidade = limpar(nomeUnidade(teste.unidade))
  const alerta = ultimo.deficitPct != null && foraDaFaixa(ultimo.deficitPct, teste.faixaOkPct)
  const okFaixa = ultimo.deficitPct != null && !alerta && !!teste.faixaOkPct
  const comparativo = ehComparativo(teste)
  const [r1, r2] = comparativo ? rotulosDosValores(teste).map(limpar) : [p.colD, p.colE]

  return (
    <View wrap={false} style={{ width: CARTAO, marginBottom: 12, borderWidth: 0.5, borderColor: LINHA, borderRadius: 4, padding: 6 }}>
      <Text style={{ fontWeight: 600, fontSize: 8.5 }}>{limpar(nomeTeste(teste))}{unidade ? ` (${unidade})` : ''}</Text>
      <Text style={[estilos.pequeno, { marginBottom: 2 }]}>
        {bilateral ? `${formatarData(ultimo.data)}: ${r1} ${num(ultimo.d)} · ${r2} ${num(ultimo.e)}` : `${formatarData(ultimo.data)}: ${num(ultimo.valor)}`}
        {bilateral && ultimo.deficitPct != null && (
          <Text style={{ color: alerta ? VERMELHO : okFaixa ? VERDE : TINTA_2, fontWeight: alerta || okFaixa ? 700 : 400 }}>{` · ${comparativo ? t().avaliacao.diferencaPct : p.colDeficit} ${num(ultimo.deficitPct)}%`}</Text>
        )}
      </Text>
      {comparativo && (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
          <Svg width={7} height={7}><Circle cx={3.5} cy={3.5} r={2.6} fill={COR_D} /></Svg>
          <Text style={[estilos.pequeno, { marginLeft: 2, marginRight: 6 }]}>{r1}</Text>
          <Svg width={7} height={7}><Rect x={1} y={1} width={5} height={5} fill={COR_E} /></Svg>
          <Text style={[estilos.pequeno, { marginLeft: 2 }]}>{r2}</Text>
        </View>
      )}
      <View style={{ position: 'relative', width: G.largura, height: G.altura }}>
        <Svg width={G.largura} height={G.altura}>
          {marcas.map((m, i) => (
            <Polyline key={i} points={`${G.esq},${y(m).toFixed(1)} ${G.largura - G.dir},${y(m).toFixed(1)}`} stroke={LINHA} strokeWidth={0.6} />
          ))}
          {bilateral ? (
            <>
              <Polyline points={linha('d')} stroke={COR_D} strokeWidth={1.4} fill="none" />
              <Polyline points={linha('e')} stroke={COR_E} strokeWidth={1.4} fill="none" />
              {serie.map((s, i) => (s.d != null ? <Circle key={`d${i}`} cx={x(i)} cy={y(s.d)} r={2.6} fill={COR_D} stroke="#ffffff" strokeWidth={0.8} /> : null))}
              {serie.map((s, i) => (s.e != null ? <Rect key={`e${i}`} x={x(i) - 2.4} y={y(s.e) - 2.4} width={4.8} height={4.8} fill={COR_E} stroke="#ffffff" strokeWidth={0.8} /> : null))}
            </>
          ) : (
            <>
              <Polyline points={linha('valor')} stroke={COR_D} strokeWidth={1.4} fill="none" />
              {serie.map((s, i) => (s.valor != null ? <Circle key={i} cx={x(i)} cy={y(s.valor)} r={2.6} fill={COR_D} stroke="#ffffff" strokeWidth={0.8} /> : null))}
            </>
          )}
        </Svg>
        {/* Rótulos dos eixos fora do desenho, na mesma fonte do relatório */}
        {marcas.map((m, i) => (
          <Text key={`y${i}`} style={{ position: 'absolute', left: 0, width: G.esq - 4, top: y(m) - 4, fontSize: 6, color: TINTA_2, textAlign: 'right' }}>
            {num(Math.round(m * 10) / 10)}
          </Text>
        ))}
        {rotulosX.map((i) => (
          <Text key={`x${i}`} style={{ position: 'absolute', left: x(i) - 20, width: 40, top: G.altura - G.base + 4, fontSize: 6, color: TINTA_2, textAlign: 'center' }}>
            {dataCurta(serie[i].data)}
          </Text>
        ))}
      </View>
    </View>
  )
}

function SessoesDor({ sessoes, cor }: { sessoes: SessaoAgenda[]; cor: string }) {
  const p = t().pdf
  const realizadas = sessoes.filter(sessaoRealizada).sort((a, b) => b.inicio.localeCompare(a.inicio))
  if (!realizadas.length) return null
  const ultimas = realizadas.slice(0, MAX_SESSOES)
  const n = (v: number | null | undefined) => (v == null ? '—' : num(v))
  return (
    <Secao titulo={p.sessoes} cor={cor}>
      <Text style={{ marginBottom: 4 }}>
        {p.sessoesResumo(realizadas.length, formatarData(realizadas[realizadas.length - 1].inicio.slice(0, 10)), formatarData(realizadas[0].inicio.slice(0, 10)))}
        {realizadas.length > MAX_SESSOES ? ` ${p.ultimasSessoes(MAX_SESSOES)}:` : ''}
      </Text>
      <Tabela
        colunas={[
          { titulo: p.colData, largura: 2, valor: (s: SessaoAgenda) => formatarData(s.inicio.slice(0, 10)) },
          { titulo: p.colDorAntes, largura: 1.5, direita: true, valor: (s) => n(s.dorAntes) },
          { titulo: p.colDorDepois, largura: 1.5, direita: true, valor: (s) => n(s.dorDepois) },
          { titulo: p.colPse, largura: 1, direita: true, valor: (s) => n(s.pse) },
          { titulo: p.colCarga, largura: 1.5, direita: true, valor: (s) => n(cargaDaSessao(s.pse, s.duracaoMin)) },
        ]}
        linhas={ultimas}
      />
    </Secao>
  )
}
