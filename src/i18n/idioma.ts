// Idioma da interface. Fica salvo no aparelho; na primeira vez segue o idioma do navegador.
// O módulo guarda o idioma atual para que funções fora do React (formatação de datas,
// valores e mensagens) também o usem. Trocar de idioma remonta o app (ver IdiomaProvider).

export type Idioma = 'pt' | 'en' | 'es'

export const IDIOMAS: { codigo: Idioma; nome: string; locale: string }[] = [
  { codigo: 'pt', nome: 'Português', locale: 'pt-BR' },
  { codigo: 'en', nome: 'English', locale: 'en-US' },
  { codigo: 'es', nome: 'Español', locale: 'es' },
]

const CHAVE = 'idioma'
let atual: Idioma = 'pt'

export const idiomaAtual = () => atual
export const localeAtual = () => IDIOMAS.find((i) => i.codigo === atual)!.locale

/** Vírgula (pt, es) ou ponto (en) como separador decimal. */
export const separadorDecimal = () => (atual === 'en' ? '.' : ',')

const ehIdioma = (v: unknown): v is Idioma => v === 'pt' || v === 'en' || v === 'es'

/** Idioma salvo no aparelho ou, se não houver, o do navegador (padrão: português). */
export function idiomaInicial(): Idioma {
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (ehIdioma(salvo)) return salvo
  } catch {
    // armazenamento indisponível (modo privado etc.)
  }
  for (const l of navigator.languages ?? [navigator.language]) {
    const c = l.slice(0, 2).toLowerCase()
    if (ehIdioma(c)) return c
  }
  return 'pt'
}

const ouvintes: ((locale: string) => void)[] = []
/** Avisa quando o idioma muda (ex.: para o login do Google e e-mails de senha saírem no idioma certo). */
export function aoMudarIdioma(f: (locale: string) => void) {
  ouvintes.push(f)
  f(localeAtual())
}

export function definirIdioma(idioma: Idioma, salvar = true) {
  atual = idioma
  if (typeof document !== 'undefined') document.documentElement.lang = localeAtual()
  for (const f of ouvintes) f(localeAtual())
  if (salvar) {
    try {
      localStorage.setItem(CHAVE, idioma)
    } catch {
      // sem problema: só não lembra na próxima vez
    }
  }
}
