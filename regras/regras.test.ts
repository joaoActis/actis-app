import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { ref, uploadBytes, type FirebaseStorage } from 'firebase/storage'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-fisio',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  })
})
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.clearStorage()
})

const fs = (ctx: RulesTestContext) => ctx.firestore() as unknown as Firestore
const st = (ctx: RulesTestContext) => ctx.storage() as unknown as FirebaseStorage

function loteCriarClinica(db: Firestore, uid: string, cid: string, extra: Record<string, unknown> = {}) {
  const lote = writeBatch(db)
  lote.set(doc(db, 'clinicas', cid), {
    nome: 'Clínica Teste',
    donoUid: uid,
    corDestaque: '#0f766e',
    diaFechamento: 2,
    logoUrl: null,
    criadoEm: serverTimestamp(),
    ...extra,
  })
  lote.set(doc(db, 'clinicas', cid, 'membros', uid), { papel: 'dono', nome: 'Ana', email: 'ana@teste.com', ativo: true, criadoEm: serverTimestamp() })
  lote.set(doc(db, 'usuarios', uid), { clinicaId: cid, nome: 'Ana', email: 'ana@teste.com', criadoEm: serverTimestamp() })
  return lote
}

async function prepararClinicaDaAna() {
  await loteCriarClinica(fs(env.authenticatedContext('ana')), 'ana', 'clinica-a').commit()
}

describe('criação da clínica', () => {
  it('usuário logado cria a própria clínica e passa a enxergá-la', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertSucceeds(loteCriarClinica(ana, 'ana', 'clinica-a').commit())
    await assertSucceeds(getDoc(doc(ana, 'clinicas', 'clinica-a')))
    await assertSucceeds(getDoc(doc(ana, 'usuarios', 'ana')))
  })

  it('não logado não cria nada', async () => {
    await assertFails(loteCriarClinica(fs(env.unauthenticatedContext()), 'ana', 'clinica-a').commit())
  })

  it('não dá para criar clínica em nome de outra pessoa', async () => {
    await assertFails(loteCriarClinica(fs(env.authenticatedContext('bruno')), 'ana', 'clinica-a').commit())
  })

  it('recusa dados inválidos (cor, dia de fechamento, campos extras)', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(loteCriarClinica(ana, 'ana', 'c1', { corDestaque: 'vermelho' }).commit())
    await assertFails(loteCriarClinica(ana, 'ana', 'c2', { diaFechamento: 40 }).commit())
    await assertFails(loteCriarClinica(ana, 'ana', 'c3', { plano: 'premium' }).commit())
  })
})

describe('isolamento entre clínicas', () => {
  beforeEach(prepararClinicaDaAna)

  it('outro usuário não lê a clínica, os membros nem o perfil da Ana', async () => {
    const bruno = fs(env.authenticatedContext('bruno'))
    await assertFails(getDoc(doc(bruno, 'clinicas', 'clinica-a')))
    await assertFails(getDoc(doc(bruno, 'clinicas', 'clinica-a', 'membros', 'ana')))
    await assertFails(getDoc(doc(bruno, 'usuarios', 'ana')))
  })

  it('visitante não logado não lê nada', async () => {
    await assertFails(getDoc(doc(fs(env.unauthenticatedContext()), 'clinicas', 'clinica-a')))
  })

  it('outro usuário não consegue se colocar como membro de uma clínica existente', async () => {
    const bruno = fs(env.authenticatedContext('bruno'))
    await assertFails(
      setDoc(doc(bruno, 'clinicas', 'clinica-a', 'membros', 'bruno'), { papel: 'dono', nome: 'B', email: 'b@b.com', ativo: true, criadoEm: serverTimestamp() }),
    )
    await assertFails(setDoc(doc(bruno, 'usuarios', 'bruno'), { clinicaId: 'clinica-a', nome: 'B', email: 'b@b.com', criadoEm: serverTimestamp() }))
  })

  it('outro usuário não altera a clínica da Ana', async () => {
    await assertFails(updateDoc(doc(fs(env.authenticatedContext('bruno')), 'clinicas', 'clinica-a'), { nome: 'Invadida' }))
  })
})

describe('edição pela dona', () => {
  beforeEach(prepararClinicaDaAna)

  it('altera nome, cor e dia de fechamento', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertSucceeds(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { nome: 'Nova', corDestaque: '#1d4ed8', diaFechamento: 5 }))
  })

  it('não troca o dono, não grava valores inválidos, não apaga', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { donoUid: 'bruno' }))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { corDestaque: '#fff' }))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { diaFechamento: 0 }))
    await assertFails(deleteDoc(doc(ana, 'clinicas', 'clinica-a')))
    await assertFails(updateDoc(doc(ana, 'usuarios', 'ana'), { clinicaId: 'outra' }))
  })
})

describe('logo (arquivos)', () => {
  beforeEach(prepararClinicaDaAna)
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

  it('dona envia logo PNG', async () => {
    await assertSucceeds(uploadBytes(ref(st(env.authenticatedContext('ana')), 'clinicas/clinica-a/logo/logo'), png, { contentType: 'image/png' }))
  })

  it('outro usuário não envia logo na clínica da Ana', async () => {
    await assertFails(uploadBytes(ref(st(env.authenticatedContext('bruno')), 'clinicas/clinica-a/logo/logo'), png, { contentType: 'image/png' }))
  })

  it('recusa arquivo que não é imagem e arquivo grande demais', async () => {
    const ana = st(env.authenticatedContext('ana'))
    await assertFails(uploadBytes(ref(ana, 'clinicas/clinica-a/logo/logo'), png, { contentType: 'text/html' }))
    await assertFails(uploadBytes(ref(ana, 'clinicas/clinica-a/logo/logo'), new Uint8Array(2 * 1024 * 1024 + 1), { contentType: 'image/png' }))
  })

  it('recusa arquivos fora da pasta da logo', async () => {
    await assertFails(uploadBytes(ref(st(env.authenticatedContext('ana')), 'clinicas/clinica-a/outros/x'), png, { contentType: 'image/png' }))
  })
})
