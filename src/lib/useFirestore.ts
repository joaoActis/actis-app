import { collection, doc, onSnapshot, orderBy, query, where, type WhereFilterOp } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from './firebase'

export interface EstadoDados<T> {
  dados: T
  carregando: boolean
  erro: boolean
}

/** Lê um documento em tempo real. `caminho` nulo = não carregar. */
export function useDocumento<T extends { id: string }>(caminho: string | null): EstadoDados<T | null> {
  const [estado, setEstado] = useState<EstadoDados<T | null>>({ dados: null, carregando: !!caminho, erro: false })
  useEffect(() => {
    if (!caminho) {
      setEstado({ dados: null, carregando: false, erro: false })
      return
    }
    setEstado((s) => ({ ...s, carregando: true }))
    return onSnapshot(
      doc(db, caminho),
      (s) => setEstado({ dados: s.exists() ? ({ id: s.id, ...s.data() } as T) : null, carregando: false, erro: false }),
      () => setEstado({ dados: null, carregando: false, erro: true }),
    )
  }, [caminho])
  return estado
}

export type Filtro = [campo: string, op: WhereFilterOp, valor: unknown]

/**
 * Lê uma coleção com filtros, em tempo real. `filtros` deve ser estável entre renderizações
 * (a chave é calculada a partir do conteúdo). `caminho` nulo = não carregar.
 */
export function useConsulta<T extends { id: string }>(caminho: string | null, filtros: Filtro[], campoOrdem: string, direcao: 'asc' | 'desc' = 'asc'): EstadoDados<T[]> {
  const [estado, setEstado] = useState<EstadoDados<T[]>>({ dados: [], carregando: !!caminho, erro: false })
  const chave = JSON.stringify(filtros)
  useEffect(() => {
    if (!caminho) {
      setEstado({ dados: [], carregando: false, erro: false })
      return
    }
    setEstado((s) => ({ ...s, carregando: true }))
    const f = (JSON.parse(chave) as Filtro[]).map(([c, op, v]) => where(c, op, v))
    return onSnapshot(
      query(collection(db, caminho), ...f, orderBy(campoOrdem, direcao)),
      (s) => setEstado({ dados: s.docs.map((d) => ({ id: d.id, ...d.data() }) as T), carregando: false, erro: false }),
      (e) => {
        console.error(e)
        setEstado({ dados: [], carregando: false, erro: true })
      },
    )
  }, [caminho, chave, campoOrdem, direcao])
  return estado
}

/** Lê uma coleção em tempo real, ordenada por um campo. */
export function useColecao<T extends { id: string }>(
  caminho: string | null,
  campoOrdem: string,
  direcao: 'asc' | 'desc' = 'asc',
): EstadoDados<T[]> {
  const [estado, setEstado] = useState<EstadoDados<T[]>>({ dados: [], carregando: !!caminho, erro: false })
  useEffect(() => {
    if (!caminho) {
      setEstado({ dados: [], carregando: false, erro: false })
      return
    }
    setEstado((s) => ({ ...s, carregando: true }))
    return onSnapshot(
      query(collection(db, caminho), orderBy(campoOrdem, direcao)),
      (s) => setEstado({ dados: s.docs.map((d) => ({ id: d.id, ...d.data() }) as T), carregando: false, erro: false }),
      () => setEstado({ dados: [], carregando: false, erro: true }),
    )
  }, [caminho, campoOrdem, direcao])
  return estado
}
