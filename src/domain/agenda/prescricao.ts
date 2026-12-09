// Prescrição da sessão: blocos temáticos com exercícios, ou texto corrido.
import type { ItemPrescricao } from './tipos'

export type ModoPrescricao = 'blocos' | 'texto'

/** Tipo do atendimento (gravado assim; o nome exibido vem do dicionário). */
export type TipoSessao = 'atendimento' | 'avaliacao' | 'reavaliacao'
export const TIPOS_SESSAO: TipoSessao[] = ['atendimento', 'avaliacao', 'reavaliacao']

export interface ExercicioBloco {
  id: string
  nome: string
  series: number | null
  /** Repetições ou tempo, em texto curto: "15", "8-10", "30s". */
  repeticoes: string
  cargaKg: number | null
}

export interface BlocoPrescricao {
  id: string
  nome: string
  exercicios: ExercicioBloco[]
}

export interface Prescricao {
  modo: ModoPrescricao
  blocos: BlocoPrescricao[]
  texto: string
}

/** Modelo de prescrição reutilizável (guardado por clínica). */
export interface ModeloPrescricao extends Prescricao {
  id: string
  nome: string
}

export const LIMITE_BLOCOS = 20
export const LIMITE_EXERCICIOS_BLOCO = 40

export function novoId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export const exercicioVazio = (): ExercicioBloco => ({ id: novoId(), nome: '', series: null, repeticoes: '', cargaKg: null })
export const blocoVazio = (nome = ''): BlocoPrescricao => ({ id: novoId(), nome, exercicios: [exercicioVazio()] })

/** Copia blocos com ids novos (para aplicar um modelo ou a sessão anterior sem misturar ids). */
export function copiarBlocos(blocos: BlocoPrescricao[]): BlocoPrescricao[] {
  return blocos.map((b) => ({ ...b, id: novoId(), exercicios: b.exercicios.map((e) => ({ ...e, id: novoId() })) }))
}

/** Número em texto ("10 kg", "7,5") → número; outro texto → null. */
function numeroDe(texto: string): number | null {
  const m = texto.replace(',', '.').match(/^\s*(\d+(?:\.\d+)?)\s*(kg)?\s*$/i)
  return m ? Number(m[1]) : null
}

/** Prescrição antiga (lista simples) → um bloco "Exercícios". Carga/observação em texto vão para o nome. */
export function blocosDeItensAntigos(itens: ItemPrescricao[], nomeBloco: string): BlocoPrescricao[] {
  const validos = itens.filter((i) => i.exercicio?.trim())
  if (!validos.length) return []
  return [
    {
      id: novoId(),
      nome: nomeBloco,
      exercicios: validos.map((i) => {
        const carga = numeroDe(i.carga ?? '')
        const extras = [carga == null && i.carga?.trim() ? i.carga.trim() : '', i.obs?.trim() ?? ''].filter(Boolean)
        return {
          id: novoId(),
          nome: extras.length ? `${i.exercicio.trim()} (${extras.join('; ')})` : i.exercicio.trim(),
          series: i.series ?? null,
          repeticoes: i.repeticoes ?? '',
          cargaKg: carga,
        }
      }),
    },
  ]
}

interface CamposPrescricaoSessao {
  prescricao?: ItemPrescricao[]
  prescricaoModo?: ModoPrescricao
  prescricaoBlocos?: BlocoPrescricao[]
  prescricaoTexto?: string
}

/** Prescrição de uma sessão, convertendo o formato antigo quando for o caso. */
export function prescricaoDaSessao(s: CamposPrescricaoSessao, nomeBlocoAntigo: string): Prescricao {
  const blocos = s.prescricaoBlocos?.length ? s.prescricaoBlocos : blocosDeItensAntigos(s.prescricao ?? [], nomeBlocoAntigo)
  return { modo: s.prescricaoModo ?? 'blocos', blocos, texto: s.prescricaoTexto ?? '' }
}

/** Remove exercícios sem nome e blocos vazios; apara textos. */
export function limparPrescricao(p: Prescricao): Prescricao {
  const blocos = p.blocos
    .map((b) => ({
      ...b,
      nome: b.nome.trim(),
      exercicios: b.exercicios.filter((e) => e.nome.trim()).map((e) => ({ ...e, nome: e.nome.trim(), repeticoes: e.repeticoes.trim() })),
    }))
    .filter((b) => b.exercicios.length > 0)
  return { modo: p.modo, blocos, texto: p.texto.trim() }
}

export function contarExercicios(blocos: BlocoPrescricao[] | undefined): number {
  return (blocos ?? []).reduce((n, b) => n + b.exercicios.length, 0)
}

/** Algo foi prescrito? (blocos com exercícios ou texto corrido) */
export function temPrescricao(s: CamposPrescricaoSessao): boolean {
  return contarExercicios(s.prescricaoBlocos) > 0 || !!s.prescricaoTexto?.trim() || (s.prescricao?.length ?? 0) > 0
}

/** Move um item de posição numa lista (sem alterar a original). */
export function mover<T>(lista: T[], de: number, para: number): T[] {
  const copia = [...lista]
  const [item] = copia.splice(de, 1)
  copia.splice(para, 0, item)
  return copia
}
