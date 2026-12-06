import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import type { SessaoAgenda } from '../domain/agenda/tipos'
import { db } from '../lib/firebase'
import type { EstadoDados } from '../lib/useFirestore'
import { caminhoSessoes } from './servicoAgenda'

/** Sessões da clínica entre duas datas ('AAAA-MM-DD', fim exclusivo). */
export function useSessoesPeriodo(cid: string, inicio: string, fimExclusivo: string): EstadoDados<SessaoAgenda[]> {
  const [estado, setEstado] = useState<EstadoDados<SessaoAgenda[]>>({ dados: [], carregando: true, erro: false })
  useEffect(() => {
    setEstado((s) => ({ ...s, carregando: true }))
    const q = query(collection(db, caminhoSessoes(cid)), where('inicio', '>=', inicio), where('inicio', '<', fimExclusivo), orderBy('inicio'))
    return onSnapshot(
      q,
      (s) => setEstado({ dados: s.docs.map((d) => ({ id: d.id, ...d.data() }) as SessaoAgenda), carregando: false, erro: false }),
      () => setEstado({ dados: [], carregando: false, erro: true }),
    )
  }, [cid, inicio, fimExclusivo])
  return estado
}

/** Todas as sessões de um paciente, mais recente primeiro. */
export function useSessoesPaciente(cid: string, pacienteId: string): EstadoDados<SessaoAgenda[]> {
  const [estado, setEstado] = useState<EstadoDados<SessaoAgenda[]>>({ dados: [], carregando: true, erro: false })
  useEffect(() => {
    setEstado((s) => ({ ...s, carregando: true }))
    const q = query(collection(db, caminhoSessoes(cid)), where('pacienteId', '==', pacienteId), orderBy('inicio', 'desc'))
    return onSnapshot(
      q,
      (s) => setEstado({ dados: s.docs.map((d) => ({ id: d.id, ...d.data() }) as SessaoAgenda), carregando: false, erro: false }),
      () => setEstado({ dados: [], carregando: false, erro: true }),
    )
  }, [cid, pacienteId])
  return estado
}
