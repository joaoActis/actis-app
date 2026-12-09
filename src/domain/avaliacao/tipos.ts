// Tipos da avaliação fisioterapêutica.

export type CategoriaTeste = 'ortopedico' | 'flexibilidade' | 'funcional' | 'demais'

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
  /** Valor de referência (texto livre, opcional). Aparece no relatório quando preenchido. */
  referencia?: string
  /** Faixa de risco (texto livre, opcional). Aparece no relatório quando preenchida. */
  faixaRisco?: string
  /**
   * Teste com dois campos que não são lados (ex.: CMJ e Squat Jump). Os valores ficam em `d` (1º) e `e` (2º)
   * e a diferença % é (1º − 2º) / 2º × 100.
   */
  campos?: [string, string]
  /** Faixa de diferença % considerada adequada; fora dela fica em alerta. Sem faixa: alerta acima de 10%. */
  faixaOkPct?: [number, number]
  /** Escala por lado além do número (ex.: queda pélvica). Opções da melhor para a pior (verde → vermelho). */
  escalaLado?: EscalaLado
  personalizado?: boolean
  /** Teste personalizado arquivado: some da escolha de testes, mas o histórico continua. */
  arquivado?: boolean
}

/** Ajuste da clínica sobre um teste padrão (id = id do teste padrão). */
export interface AjusteTeste {
  id: string
  referencia?: string
  faixaRisco?: string
}

export interface EscalaLado {
  rotulo: string
  opcoes: string[]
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
  /** Cópia da referência/faixa de risco da biblioteca quando o teste foi adicionado. */
  referencia?: string
  faixaRisco?: string
  campos?: [string, string]
  faixaOkPct?: [number, number]
  escalaLado?: EscalaLado
  d?: number | null
  e?: number | null
  valor?: number | null
  resultadoD?: string | null
  resultadoE?: string | null
  dorD?: number | null
  dorE?: number | null
  escalaD?: string | null
  escalaE?: string | null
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
  /** Opcional (avaliações antigas não têm). */
  examesComplementares?: ExameComplementar[]
  diagnostico?: string
  sugestoes?: string
}

export interface ExameComplementar {
  tipo: string
  data: string // AAAA-MM-DD ou vazio
  resultado: string
}

export type DadosAvaliacao = Omit<Avaliacao, 'id'>
