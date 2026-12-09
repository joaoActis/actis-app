import { doc, onSnapshot } from 'firebase/firestore'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { COR_PADRAO, visualPersonalizado } from '../config/produto'
import { paletaDaMarca } from '../lib/cor'
import { db } from '../lib/firebase'
import type { Clinica, Membro } from './tipos'

type EstadoClinica =
  | { status: 'carregando' }
  | { status: 'sem-clinica' }
  | { status: 'erro' }
  /** A dona/o dono removeu esta pessoa da equipe. */
  | { status: 'sem-acesso' }
  | { status: 'pronta'; clinica: Clinica; membro: Membro }

const ClinicaContext = createContext<EstadoClinica>({ status: 'carregando' })

function aplicarCor(cor: string) {
  const { tinta, texto } = paletaDaMarca(cor)
  const raiz = document.documentElement.style
  raiz.setProperty('--brand', cor)
  raiz.setProperty('--brand-tinta', tinta)
  raiz.setProperty('--brand-texto', texto)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cor)
}

export function ClinicaProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoClinica>({ status: 'carregando' })

  useEffect(() => {
    let pararClinica: (() => void) | undefined
    let pararMembro: (() => void) | undefined
    const pararInternos = () => {
      pararClinica?.()
      pararMembro?.()
    }
    // Quem perdeu o acesso também não lê a clínica: nesse caso o aviso de acesso removido prevalece.
    const falhar = () => setEstado((atual) => (atual.status === 'sem-acesso' ? atual : { status: 'erro' }))

    const pararUsuario = onSnapshot(
      doc(db, 'usuarios', uid),
      (snapUsuario) => {
        pararInternos()
        if (!snapUsuario.exists()) {
          setEstado({ status: 'sem-clinica' })
          return
        }
        const clinicaId = snapUsuario.data().clinicaId as string
        let clinica: Clinica | undefined
        let membro: Membro | undefined
        const atualizar = () => {
          if (clinica && membro) setEstado({ status: 'pronta', clinica, membro })
        }
        pararClinica = onSnapshot(
          doc(db, 'clinicas', clinicaId),
          (s) => {
            clinica = { id: s.id, ...(s.data() as Omit<Clinica, 'id'>) }
            atualizar()
          },
          falhar,
        )
        pararMembro = onSnapshot(
          doc(db, 'clinicas', clinicaId, 'membros', uid),
          (s) => {
            membro = { uid: s.id, ...(s.data() as Omit<Membro, 'uid'>) }
            if (membro.ativo === false) return setEstado({ status: 'sem-acesso' })
            atualizar()
          },
          falhar,
        )
      },
      falhar,
    )
    return () => {
      pararUsuario()
      pararInternos()
    }
  }, [uid])

  const cor = estado.status === 'pronta' && visualPersonalizado(estado.clinica) ? estado.clinica.corDestaque : COR_PADRAO
  useEffect(() => aplicarCor(cor), [cor])

  return <ClinicaContext.Provider value={estado}>{children}</ClinicaContext.Provider>
}

export function useEstadoClinica() {
  return useContext(ClinicaContext)
}

/** Clínica e membro atuais (usar apenas dentro das telas do app). */
export function useClinica() {
  const estado = useContext(ClinicaContext)
  if (estado.status !== 'pronta') throw new Error('useClinica chamado sem clínica carregada')
  return estado
}
