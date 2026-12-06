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

export const formatarNumero = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString(localeAtual(), { maximumFractionDigits: 2 }))
