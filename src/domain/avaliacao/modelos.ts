import { BIBLIOTECA_PADRAO } from './biblioteca'
import type { Anamnese, Avaliacao, DadosAvaliacao, DefinicaoTeste, Esporte, ExameComplementar, ResultadoTeste } from './tipos'

export const ANAMNESE_VAZIA: Anamnese = {
  queixaPrincipal: '',
  queixasSecundarias: '',
  historicoQueixa: '',
  historicoLesoes: '',
  medicamentos: '',
  comorbidades: '',
  alimentacao: '',
  habitos: '',
  estresse: '',
  ansiedade: '',
  sonoQualidade: null,
  sonoHoras: '',
  sonoAcorda: '',
  expectativas: '',
}

export const ESPORTE_VAZIO: Esporte = { modalidade: '', inicio: '', status: '', volume: '', obs: '' }

export const EXAME_VAZIO: ExameComplementar = { tipo: '', data: '', resultado: '' }

export function resultadoVazio(t: DefinicaoTeste): ResultadoTeste {
  return {
    testeId: t.id,
    nome: t.nome,
    categoria: t.categoria,
    tipo: t.tipo,
    unidade: t.unidade,
    melhor: t.melhor,
    opcoes: t.opcoes,
    campos: t.campos,
    faixaOkPct: t.faixaOkPct,
    escalaLado: t.escalaLado,
    referencia: t.referencia?.trim() || undefined,
    faixaRisco: t.faixaRisco?.trim() || undefined,
    obs: '',
  }
}

/**
 * Nova avaliação. Se houver uma anterior, vira reavaliação: repete anamnese, esporte,
 * medidas e a lista de testes (com os resultados em branco), para comparar depois.
 * Exames complementares e diagnóstico começam em branco.
 */
export function novaAvaliacao(data: string, anterior?: Avaliacao): DadosAvaliacao {
  const opcionais = { examesComplementares: [], diagnostico: '', sugestoes: '' }
  if (!anterior) {
    return { data, tipo: 'inicial', anamnese: { ...ANAMNESE_VAZIA }, esporte: { ...ESPORTE_VAZIO }, exameFisico: '', pesoKg: null, alturaCm: null, testes: [], ...opcionais }
  }
  return {
    data,
    tipo: 'reavaliacao',
    anamnese: { ...ANAMNESE_VAZIA, ...anterior.anamnese },
    esporte: { ...ESPORTE_VAZIO, ...anterior.esporte },
    exameFisico: '',
    pesoKg: anterior.pesoKg,
    alturaCm: anterior.alturaCm,
    // Testes padrão vêm da biblioteca atual (se o teste mudou de formato, a reavaliação já usa o novo).
    testes: anterior.testes.map((r) => {
      const padrao = BIBLIOTECA_PADRAO.find((d) => d.id === r.testeId)
      if (padrao) return { ...resultadoVazio(padrao), referencia: r.referencia, faixaRisco: r.faixaRisco }
      const { testeId, nome, categoria, tipo, unidade, melhor, opcoes, campos, faixaOkPct, escalaLado, referencia, faixaRisco } = r
      return { testeId, nome, categoria, tipo, unidade, melhor, opcoes, campos, faixaOkPct, escalaLado, referencia, faixaRisco, obs: '' }
    }),
    ...opcionais,
  }
}

/** Exames sem nada escrito são descartados ao salvar. */
export function examesPreenchidos(lista: ExameComplementar[] | undefined): ExameComplementar[] {
  return (lista ?? [])
    .map((x) => ({ tipo: x.tipo.trim(), data: x.data, resultado: x.resultado.trim() }))
    .filter((x) => x.tipo || x.resultado)
}
