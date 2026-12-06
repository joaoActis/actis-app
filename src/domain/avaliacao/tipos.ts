// Tipos da avaliação fisioterapêutica.

export type CategoriaTeste = 'ortopedico' | 'flexibilidade' | 'funcional' | 'demais'

export const ROTULO_CATEGORIA: Record<CategoriaTeste, string> = {
  ortopedico: 'Testes ortopédicos',
  flexibilidade: 'Flexibilidade / mobilidade',
  funcional: 'Testes funcionais',
  demais: 'Demais testes funcionais',
}

/**
 * - qualitativo: resultado por lado (ex.: Positivo/Negativo) + dor 0–10 por lado
 * - bilateral: número por lado (D e E), com cálculo de déficit entre os lados
 * - unico: um único número (ex.: TUG, TC6)
 */
export type TipoResultado = 'qualitativo' | 'bilateral' | 'unico'

export interface DefinicaoTeste {
  id: string
  nome: string
  categoria: CategoriaTeste
  regiao: string
  tipo: TipoResultado
  unidade?: string // °, cm, s, reps, kg, m, cmH₂O, pontos
  /** Para números: valor maior é melhor (padrão) ou menor é melhor (ex.: tempo). */
  melhor?: 'maior' | 'menor'
  /** Para qualitativos: as duas opções de resultado. Padrão: Positivo/Negativo. */
  opcoes?: [string, string]
  referencia?: string
  personalizado?: boolean
}

export type Lado = 'D' | 'E'

/** Resultado de um teste numa avaliação. Guarda uma cópia da definição para o histórico não mudar. */
export interface ResultadoTeste {
  testeId: string
  nome: string
  categoria: CategoriaTeste
  tipo: TipoResultado
  unidade?: string
  melhor?: 'maior' | 'menor'
  opcoes?: [string, string]
  d?: number | null
  e?: number | null
  valor?: number | null
  resultadoD?: string | null
  resultadoE?: string | null
  dorD?: number | null
  dorE?: number | null
  obs?: string
}

export interface Anamnese {
  queixaPrincipal: string
  queixasSecundarias: string
  historicoQueixa: string
  historicoLesoes: string
  medicamentos: string
  comorbidades: string
  alimentacao: string
  habitos: string
  estresse: string
  ansiedade: string
  sonoQualidade: number | null
  sonoHoras: string
  sonoAcorda: string
  expectativas: string
}

export interface Esporte {
  modalidade: string
  inicio: string
  status: string
  volume: string
  obs: string
}

export interface Avaliacao {
  id: string
  data: string // AAAA-MM-DD
  tipo: 'inicial' | 'reavaliacao'
  anamnese: Anamnese
  esporte: Esporte
  exameFisico: string
  pesoKg: number | null
  alturaCm: number | null
  testes: ResultadoTeste[]
}

export type DadosAvaliacao = Omit<Avaliacao, 'id'>
