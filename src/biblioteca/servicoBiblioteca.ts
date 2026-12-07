// Biblioteca de testes da clínica: testes personalizados e ajustes (referência / faixa de risco)
// sobre os testes padrão.
import { addDoc, collection, doc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { useMemo } from 'react'
import { montarBiblioteca } from '../domain/avaliacao/biblioteca'
import type { AjusteTeste, DefinicaoTeste } from '../domain/avaliacao/tipos'
import { db } from '../lib/firebase'
import { useColecao } from '../lib/useFirestore'

export const caminhoTestes = (cid: string) => `clinicas/${cid}/testes`
export const caminhoAjustesTestes = (cid: string) => `clinicas/${cid}/ajustesTestes`

export type DadosTestePersonalizado = Omit<DefinicaoTeste, 'id' | 'personalizado' | 'arquivado'>

function limparTeste(t: DadosTestePersonalizado): DadosTestePersonalizado {
  const base: DadosTestePersonalizado = {
    nome: t.nome.trim(),
    categoria: t.categoria,
    regiao: 'Personalizados',
    tipo: t.tipo,
    referencia: t.referencia?.trim() ?? '',
    faixaRisco: t.faixaRisco?.trim() ?? '',
  }
  if (t.tipo !== 'qualitativo') {
    base.unidade = t.unidade?.trim()
    base.melhor = t.melhor ?? 'maior'
  }
  return base
}

export async function criarTestePersonalizado(cid: string, teste: DadosTestePersonalizado): Promise<DefinicaoTeste> {
  const dados = limparTeste(teste)
  const ref = await addDoc(collection(db, caminhoTestes(cid)), { ...dados, criadoEm: serverTimestamp() })
  return { ...dados, id: ref.id, personalizado: true }
}

/** Edita um teste personalizado. Unidade/“melhor” somem se o tipo virar qualitativo. */
export async function atualizarTestePersonalizado(cid: string, id: string, teste: DadosTestePersonalizado) {
  const dados = limparTeste(teste)
  // Campos que deixaram de valer ficam nulos (o app os lê como ausentes).
  await updateDoc(doc(db, caminhoTestes(cid), id), {
    ...dados,
    unidade: dados.unidade ?? null,
    melhor: dados.melhor ?? null,
    atualizadoEm: serverTimestamp(),
  })
}

export async function arquivarTeste(cid: string, id: string, arquivado: boolean) {
  await updateDoc(doc(db, caminhoTestes(cid), id), { arquivado, atualizadoEm: serverTimestamp() })
}

/** Referência e faixa de risco da clínica para um teste padrão. */
export async function salvarAjustePadrao(cid: string, testeId: string, ajuste: { referencia: string; faixaRisco: string }) {
  await setDoc(doc(db, caminhoAjustesTestes(cid), testeId), {
    referencia: ajuste.referencia.trim(),
    faixaRisco: ajuste.faixaRisco.trim(),
    atualizadoEm: serverTimestamp(),
  })
}

function semNulos(t: DefinicaoTeste): DefinicaoTeste {
  return { ...t, unidade: t.unidade ?? undefined, melhor: t.melhor ?? undefined }
}

/** Biblioteca completa da clínica, em tempo real. `ativo` falso = não carrega. */
export function useBiblioteca(cid: string, { ativo = true, incluirArquivados = false } = {}) {
  const personalizados = useColecao<DefinicaoTeste>(ativo ? caminhoTestes(cid) : null, 'nome')
  const ajustes = useColecao<AjusteTeste>(ativo ? caminhoAjustesTestes(cid) : null, 'atualizadoEm')
  const testes = useMemo(
    () => montarBiblioteca(personalizados.dados.map(semNulos), ajustes.dados, incluirArquivados),
    [personalizados.dados, ajustes.dados, incluirArquivados],
  )
  return { testes, carregando: personalizados.carregando || ajustes.carregando, erro: personalizados.erro || ajustes.erro }
}

/** Biblioteca completa (inclusive arquivados), lida uma vez — usada no relatório PDF. */
export async function carregarBiblioteca(cid: string): Promise<DefinicaoTeste[]> {
  const [p, a] = await Promise.all([getDocs(collection(db, caminhoTestes(cid))), getDocs(collection(db, caminhoAjustesTestes(cid)))])
  return montarBiblioteca(
    p.docs.map((d) => semNulos({ id: d.id, ...d.data() } as DefinicaoTeste)),
    a.docs.map((d) => ({ id: d.id, ...d.data() }) as AjusteTeste),
    true,
  )
}
