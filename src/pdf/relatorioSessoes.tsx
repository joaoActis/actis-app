// PDFs de sessões (uma sessão ou o histórico completo) e do planejamento do tratamento.
import { Text, View } from '@react-pdf/renderer'
import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import type { Clinica, Membro } from '../clinica/tipos'
import { faseNaData, sessaoRealizada } from '../domain/agenda/calculos'
import { hora } from '../domain/agenda/datas'
import { contarExercicios, prescricaoDaSessao, type ExercicioBloco } from '../domain/agenda/prescricao'
import type { Planejamento, SessaoAgenda } from '../domain/agenda/tipos'
import { t } from '../i18n'
import { formatarData, hoje } from '../lib/datas'
import { db } from '../lib/firebase'
import { formatarNumero as num } from '../pages/avaliacoes/rotulos'
import { Assinatura, baixarPdf, Campos, estilos, LINHA, limpar, marcaDa, nomeArquivo, Paragrafo, Relatorio, Secao, Tabela } from './base'

/** Quem gera o relatório (assina no fim). */
export interface Responsavel {
  nome: string
  registro?: string
}

interface DadosBase {
  clinica: Clinica
  pacienteNome: string
  responsavel: Responsavel
}

/** Nome (e registro) de quem atendeu, a partir da equipe; se não achar, fica vazio. */
function nomeProfissional(m?: Pick<Membro, 'nome' | 'registro'>): string {
  if (!m) return ''
  return m.registro?.trim() ? `${m.nome} (${m.registro.trim()})` : m.nome
}

function subtitulo(paciente: string, profissional?: string, extra?: string) {
  const p = t().pdf
  return [`${p.pacienteRotulo}: ${limpar(paciente)}`, profissional ? `${p.profissional}: ${limpar(profissional)}` : '', extra ?? ''].filter(Boolean).join('\n')
}

// ── Conteúdo de uma sessão ──

function TabelaExercicios({ exercicios }: { exercicios: ExercicioBloco[] }) {
  const p = t().pdf
  return (
    <Tabela
      colunas={[
        { titulo: p.colExercicio, largura: 6, valor: (e: ExercicioBloco) => e.nome },
        { titulo: p.colSeries, largura: 1.2, direita: true, valor: (e) => (e.series != null ? String(e.series) : '—') },
        { titulo: p.colReps, largura: 1.8, direita: true, valor: (e) => e.repeticoes || '—' },
        { titulo: p.colCargaKg, largura: 1.6, direita: true, valor: (e) => (e.cargaKg != null ? num(e.cargaKg) : '—') },
      ]}
      linhas={exercicios}
    />
  )
}

/** Prescrição: blocos com exercícios, ou o texto corrido. */
function PrescricaoPdf({ sessao }: { sessao: SessaoAgenda }) {
  const tt = t()
  const pr = prescricaoDaSessao(sessao, tt.agenda.prescricao)
  if (pr.modo === 'texto' && pr.texto.trim()) return <Paragrafo rotulo={tt.pdf.prescricao} texto={pr.texto} />
  if (contarExercicios(pr.blocos) === 0) return <Text style={[estilos.pequeno, { marginBottom: 4 }]}>{tt.pdf.semPrescricao}</Text>
  return (
    <View>
      {pr.blocos.map((b) => (
        <View key={b.id} style={{ marginBottom: 6 }}>
          <Text style={[estilos.negrito, { fontSize: 8.5, marginBottom: 2, textTransform: 'uppercase' }]}>{limpar(b.nome || tt.agenda.bloco)}</Text>
          <TabelaExercicios exercicios={b.exercicios} />
        </View>
      ))}
    </View>
  )
}

function camposSessao(s: SessaoAgenda, profissional?: string): [string, string | null][] {
  const tt = t()
  const a = tt.agenda
  return [
    [a.dataSessao, `${formatarData(s.inicio.slice(0, 10))} · ${hora(s.inicio)}`],
    [a.tipo, a.tiposSessao[s.tipoSessao ?? 'atendimento']],
    [a.objetivoDia, s.objetivo?.trim() || null],
    [tt.pdf.profissional, profissional || null],
  ]
}

/** Uma sessão no histórico: dados, prescrição, evolução, observações e dor/PSE. */
function BlocoSessao({ s, cor, profissional }: { s: SessaoAgenda; cor: string; profissional?: string }) {
  const tt = t()
  const p = tt.pdf
  const dor = [
    s.dorAntes != null ? `${tt.agenda.dorAntes}: ${num(s.dorAntes)}` : '',
    s.dorDepois != null ? `${tt.agenda.dorDepois}: ${num(s.dorDepois)}` : '',
    s.pse != null ? `${tt.agenda.pseSessao}: ${num(s.pse)}` : '',
    s.duracaoMin ? `${p.duracao}: ${s.duracaoMin} min` : '',
  ].filter(Boolean)
  return (
    <Secao titulo={`${formatarData(s.inicio.slice(0, 10))} · ${tt.agenda.tiposSessao[s.tipoSessao ?? 'atendimento']}`} cor={cor}>
      <Campos itens={camposSessao(s, profissional).slice(1)} />
      <PrescricaoPdf sessao={s} />
      {s.evolucaoTexto?.trim() && <Paragrafo rotulo={p.evolucaoSessao} texto={s.evolucaoTexto} />}
      {s.observacoes?.trim() && <Paragrafo rotulo={p.observacoes} texto={s.observacoes} />}
      {dor.length > 0 && <Text style={[estilos.pequeno, { marginTop: 2 }]}>{dor.join('   ·   ')}</Text>}
      <View style={{ marginTop: 8, height: 0.5, backgroundColor: LINHA }} />
    </Secao>
  )
}

// ── 1. Uma sessão ──

export async function baixarPdfSessao(d: DadosBase & { sessao: SessaoAgenda }) {
  const tt = t()
  const p = tt.pdf
  const [marca, membroSnap] = await Promise.all([
    marcaDa(d.clinica),
    getDoc(doc(db, 'clinicas', d.clinica.id, 'membros', d.sessao.fisioId)).catch(() => null),
  ])
  const quemAtendeu = membroSnap?.exists() ? nomeProfissional(membroSnap.data() as Membro) : nomeProfissional(d.responsavel)
  const s = d.sessao
  await baixarPdf(
    <Relatorio marca={marca} titulo={p.tituloSessao} subtitulo={subtitulo(d.pacienteNome, quemAtendeu)} confidencial>
      <Secao titulo={p.tituloSessao} cor={marca.cor}>
        <Campos itens={camposSessao(s).slice(0, 3)} />
      </Secao>
      <Secao titulo={p.prescricao} cor={marca.cor}>
        <PrescricaoPdf sessao={s} />
      </Secao>
      {s.observacoes?.trim() && (
        <Secao titulo={p.observacoes} cor={marca.cor}>
          <Text style={{ lineHeight: 1.35 }}>{limpar(s.observacoes.trim())}</Text>
        </Secao>
      )}
      <Assinatura nome={d.responsavel.nome} registro={d.responsavel.registro} />
    </Relatorio>,
    nomeArquivo(p.tituloSessao, d.pacienteNome, s.inicio.slice(0, 10)),
  )
}

// ── 2. Histórico de sessões realizadas ──

export async function baixarHistoricoSessoes(d: DadosBase & { sessoes: SessaoAgenda[] }) {
  const tt = t()
  const p = tt.pdf
  const [marca, membrosSnap] = await Promise.all([
    marcaDa(d.clinica),
    getDocs(collection(db, 'clinicas', d.clinica.id, 'membros')).catch(() => null),
  ])
  const membros = new Map((membrosSnap?.docs ?? []).map((m) => [m.id, m.data() as Membro]))
  const realizadas = d.sessoes.filter(sessaoRealizada).sort((a, b) => a.inicio.localeCompare(b.inicio))
  const resumo = realizadas.length
    ? p.historicoResumo(realizadas.length, formatarData(realizadas[0].inicio.slice(0, 10)), formatarData(realizadas[realizadas.length - 1].inicio.slice(0, 10)))
    : p.semSessoes

  await baixarPdf(
    <Relatorio marca={marca} titulo={p.tituloHistorico} subtitulo={subtitulo(d.pacienteNome, undefined, resumo)} confidencial>
      {realizadas.length === 0 && <Text style={{ marginTop: 16 }}>{p.semSessoes}</Text>}
      {realizadas.map((s) => (
        <BlocoSessao key={s.id} s={s} cor={marca.cor} profissional={nomeProfissional(membros.get(s.fisioId))} />
      ))}
      <Assinatura nome={d.responsavel.nome} registro={d.responsavel.registro} />
    </Relatorio>,
    nomeArquivo(p.tituloHistorico, d.pacienteNome, hoje()),
  )
}

// ── 3. Planejamento ──

export async function baixarPlanejamento(d: DadosBase & { planejamento: Planejamento }) {
  const tt = t()
  const p = tt.pdf
  const pa = tt.pacientes
  const marca = await marcaDa(d.clinica)
  const pl = d.planejamento
  const fases = [...(pl.fases ?? [])].sort((a, b) => a.inicio.localeCompare(b.inicio))
  const atual = faseNaData(fases, hoje())
  const temMetas = !!(pl.metaCurto?.trim() || pl.metaMedio?.trim() || pl.metaLongo?.trim())

  await baixarPdf(
    <Relatorio
      marca={marca}
      titulo={p.tituloPlanejamento}
      subtitulo={subtitulo(d.pacienteNome, nomeProfissional(d.responsavel), atual ? `${p.faseAtualRotulo}: ${limpar(atual.nome)}` : undefined)}
      confidencial
    >
      {!temMetas && fases.length === 0 && <Text style={{ marginTop: 16 }}>{p.semPlanejamento}</Text>}
      {temMetas && (
        <Secao titulo={p.metas} cor={marca.cor}>
          {pl.metaCurto?.trim() && <Paragrafo rotulo={pa.curto} texto={pl.metaCurto} />}
          {pl.metaMedio?.trim() && <Paragrafo rotulo={pa.medio} texto={pl.metaMedio} />}
          {pl.metaLongo?.trim() && <Paragrafo rotulo={pa.longo} texto={pl.metaLongo} />}
        </Secao>
      )}
      {fases.length > 0 && (
        <Secao titulo={p.fases} cor={marca.cor}>
          {fases.map((f, i) => (
            <View key={f.id} wrap={false} style={{ marginBottom: 8, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: f === atual ? marca.cor : LINHA }}>
              <Text style={estilos.negrito}>{limpar(`${i + 1}. ${f.nome}`)}</Text>
              <Text style={[estilos.pequeno, { marginBottom: 2 }]}>{pa.intervalo(formatarData(f.inicio), formatarData(f.fim))}</Text>
              {f.objetivos?.trim() && <Text style={{ lineHeight: 1.35 }}>{limpar(f.objetivos.trim())}</Text>}
            </View>
          ))}
        </Secao>
      )}
      <Assinatura nome={d.responsavel.nome} registro={d.responsavel.registro} />
    </Relatorio>,
    nomeArquivo(p.tituloPlanejamento, d.pacienteNome, hoje()),
  )
}
