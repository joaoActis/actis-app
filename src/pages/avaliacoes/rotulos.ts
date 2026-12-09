// Nomes exibidos da avaliação. No banco tudo fica como foi gravado (em português);
// aqui só trocamos o que aparece na tela pelo idioma atual.
import type { CategoriaTeste } from '../../domain/avaliacao/tipos'
import { localeAtual, t } from '../../i18n'

/** Nome do teste: os da biblioteca padrão são traduzidos; os personalizados ficam como o fisio escreveu. */
export function nomeTeste(teste: { id?: string; testeId?: string; nome: string }): string {
  const id = teste.testeId ?? teste.id ?? ''
  return id.startsWith('pad-') ? (t().avaliacao.nomes[teste.nome] ?? teste.nome) : teste.nome
}

export const nomeRegiao = (r: string) => t().avaliacao.regioes[r] ?? r
export const nomeValor = (v: string) => t().avaliacao.valores[v] ?? v
export const nomeUnidade = (u?: string) => (u ? (t().avaliacao.unidades[u] ?? u) : '')
export const nomeCategoria = (c: CategoriaTeste) => t().avaliacao.categorias[c]
export const CATEGORIAS: CategoriaTeste[] = ['ortopedico', 'flexibilidade', 'funcional', 'demais']

/** Texto para busca: minúsculas e sem acentos. */
export const normalizarBusca = (texto: string) => texto.toLocaleLowerCase(localeAtual()).normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Resumo do formato do resultado, ex.: "D/E · °" ou "D/E · qualitativo". */
export function resumoTipo(x: { tipo: string; unidade?: string; campos?: [string, string] }): string {
  const av = t().avaliacao
  if (x.tipo === 'qualitativo') return `${av.lados} · ${av.qualitativo}`
  if (x.campos) return `${x.campos.map(nomeValor).join(' / ')} · ${nomeUnidade(x.unidade)}`
  return `${x.tipo === 'bilateral' ? `${av.lados} · ` : ''}${nomeUnidade(x.unidade)}`
}

export const formatarNumero = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString(localeAtual(), { maximumFractionDigits: 2 }))

/** Cores das escalas por lado (ex.: queda pélvica), da melhor opção para a pior. */
const CORES_ESCALA = [
  { classe: 'border-emerald-300 bg-emerald-50 text-emerald-800', fundo: '#d1fae5', texto: '#065f46' },
  { classe: 'border-lime-300 bg-lime-50 text-lime-800', fundo: '#ecfccb', texto: '#3f6212' },
  { classe: 'border-amber-300 bg-amber-50 text-amber-800', fundo: '#fef3c7', texto: '#92400e' },
  { classe: 'border-red-300 bg-red-50 text-red-800', fundo: '#fee2e2', texto: '#991b1b' },
]

/** Cor da opção escolhida numa escala por lado (a última opção é sempre o alerta, vermelho). */
export function corEscala(opcoes: string[], valor: string | null | undefined) {
  const i = valor ? opcoes.indexOf(valor) : -1
  if (i < 0) return null
  const pos = opcoes.length <= 1 ? 0 : Math.round((i * (CORES_ESCALA.length - 1)) / (opcoes.length - 1))
  return CORES_ESCALA[pos]
}

/** Rótulos dos dois valores de um teste bilateral: lados (Direito/Esquerdo) ou campos próprios (ex.: CMJ e SJ). */
export function rotulosDosValores(x: { campos?: [string, string] }): [string, string] {
  const av = t().avaliacao
  return x.campos ? [nomeValor(x.campos[0]), nomeValor(x.campos[1])] : [av.direito, av.esquerdo]
}
