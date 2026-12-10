import { createContext, Fragment, useContext, useState, type ReactNode } from 'react'
import { definirIdioma, idiomaAtual, idiomaInicial, type Idioma } from './idioma'
import { acesso } from './textos/acesso'
import { agenda } from './textos/agenda'
import { avaliacao } from './textos/avaliacao'
import { comum } from './textos/comum'
import { equipe } from './textos/equipe'
import { monitoramento } from './textos/monitoramento'
import { balanco } from './textos/balanco'
import { comissoes } from './textos/comissoes'
import { extrato } from './textos/extrato'
import { financeiro } from './textos/financeiro'
import { pacientes } from './textos/pacientes'
import { paginas } from './textos/paginas'
import { pdf } from './textos/pdf'

export { IDIOMAS, idiomaAtual, localeAtual, type Idioma } from './idioma'

// Cada área do app tem seus textos num arquivo de ./textos (com os três idiomas lado a lado).
const AREAS = { comum, acesso, paginas, financeiro, agenda, pacientes, avaliacao, pdf, equipe, monitoramento, balanco, comissoes, extrato }

type Areas = typeof AREAS
export type Dicionario = { [K in keyof Areas]: Areas[K]['pt'] }

function montar(idioma: Idioma): Dicionario {
  return Object.fromEntries(Object.entries(AREAS).map(([k, v]) => [k, v[idioma]])) as Dicionario
}
const DICIONARIOS: Record<Idioma, Dicionario> = { pt: montar('pt'), en: montar('en'), es: montar('es') }

/** Textos do idioma atual (para usar fora de componentes). Nos componentes, prefira useT(). */
export const t = (): Dicionario => DICIONARIOS[idiomaAtual()]

const Contexto = createContext<{ idioma: Idioma; mudarIdioma: (i: Idioma) => void } | null>(null)

/** Mantém o idioma escolhido. Ao trocar, remonta o app para que tudo seja redesenhado no novo idioma. */
export function IdiomaProvider({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(() => {
    const i = idiomaInicial()
    definirIdioma(i, false)
    return i
  })
  const mudarIdioma = (i: Idioma) => {
    definirIdioma(i)
    setIdioma(i)
  }
  return (
    <Contexto.Provider value={{ idioma, mudarIdioma }}>
      <Fragment key={idioma}>{children}</Fragment>
    </Contexto.Provider>
  )
}

export function useIdioma() {
  const c = useContext(Contexto)
  if (!c) throw new Error('useIdioma fora do IdiomaProvider')
  return c
}

export function useT(): Dicionario {
  return DICIONARIOS[useIdioma().idioma]
}
