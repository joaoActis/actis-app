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
export function resumoTipo(x: { tipo: string; unidade?: string }): string {
  const av = t().avaliacao
  if (x.tipo === 'qualitativo') return `${av.lados} · ${av.qualitativo}`
  return `${x.tipo === 'bilateral' ? `${av.lados} · ` : ''}${nomeUnidade(x.unidade)}`
}

export const formatarNumero = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString(localeAtual(), { maximumFractionDigits: 2 }))
