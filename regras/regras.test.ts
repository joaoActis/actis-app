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
    // Projeto separado do usado no app, para os testes nunca apagarem dados de teste manuais.
    projectId: 'demo-regras',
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

async function definirPlano(plano: string) {
  await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(fs(ctx), 'clinicas', 'clinica-a'), { plano }))
}

describe('edição pela dona', () => {
  beforeEach(prepararClinicaDaAna)

  it('altera nome e dia de fechamento', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertSucceeds(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { nome: 'Nova', diaFechamento: 5 }))
  })

  it('cor e logo próprias só no plano Personalizado; o plano não é alterado pelo app', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { corDestaque: '#1d4ed8' }))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { logoUrl: 'https://exemplo.test/logo.png' }))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { plano: 'personalizado' }))
    await definirPlano('personalizado')
    await assertSucceeds(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { corDestaque: '#1d4ed8' }))
    await assertFails(updateDoc(doc(ana, 'clinicas', 'clinica-a'), { plano: 'essencial' }))
  })

  it('não cria clínica já no plano Personalizado', async () => {
    await assertFails(loteCriarClinica(fs(env.authenticatedContext('bia')), 'bia', 'clinica-b', { plano: 'personalizado' }).commit())
  })

  it('define a comissão dos membros, e só a comissão', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    const membro = doc(ana, 'clinicas/clinica-a/membros/ana')
    await assertSucceeds(updateDoc(membro, { comissaoPct: 40 }))
    await assertFails(updateDoc(membro, { comissaoPct: 140 }))
    await assertFails(updateDoc(membro, { papel: 'fisio' }))
    await assertFails(updateDoc(doc(fs(env.authenticatedContext('bruno')), 'clinicas/clinica-a/membros/ana'), { comissaoPct: 10 }))
  })

  it('cadastra e edita membros da equipe; o dono continua dono', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    const novo = { papel: 'fisio', nome: 'Carla', email: 'carla@teste.com', registro: 'CREFITO 123', comissaoPct: 40, ativo: true, criadoEm: serverTimestamp() }
    const lote = writeBatch(ana)
    lote.set(doc(ana, 'clinicas/clinica-a/membros/carla'), novo)
    lote.set(doc(ana, 'usuarios/carla'), { clinicaId: 'clinica-a', nome: 'Carla', email: 'carla@teste.com', criadoEm: serverTimestamp() })
    await assertSucceeds(lote.commit())
    const carla = doc(ana, 'clinicas/clinica-a/membros/carla')
    await assertSucceeds(updateDoc(carla, { papel: 'secretaria', comissaoPct: 0, ativo: false }))
    await assertFails(updateDoc(carla, { papel: 'dono' }))
    await assertFails(updateDoc(carla, { email: 'outro@teste.com' }))
    await assertFails(updateDoc(doc(ana, 'clinicas/clinica-a/membros/ana'), { ativo: false }))
    await assertFails(setDoc(doc(ana, 'clinicas/clinica-a/membros/dani'), { ...novo, papel: 'dono' }))
    await assertFails(setDoc(doc(ana, 'usuarios/eva'), { clinicaId: 'clinica-a', nome: 'Eva', email: 'e@e.com', criadoEm: serverTimestamp() }))
    // Um fisio não cadastra ninguém.
    await assertFails(setDoc(doc(fs(env.authenticatedContext('carla')), 'clinicas/clinica-a/membros/fabi'), novo))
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

function dadosPaciente(uid: string, extra: Record<string, unknown> = {}) {
  return {
    nome: 'Maria Teste',
    nascimento: '1988-06-12',
    sexo: 'F',
    telefone: '',
    email: '',
    ocupacao: '',
    domMMSS: '',
    domMMII: '',
    observacoes: '',
    ativo: true,
    consentimento: { aceito: true, versao: '1', registradoEm: serverTimestamp() },
    criadoPor: uid,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
    ...extra,
  }
}

function dadosAvaliacao(uid: string, extra: Record<string, unknown> = {}) {
  return {
    data: '2026-12-01',
    tipo: 'inicial',
    anamnese: { queixaPrincipal: 'Dor no joelho' },
    esporte: {},
    exameFisico: '',
    pesoKg: null,
    alturaCm: null,
    testes: [{ testeId: 'dorsi', nome: 'Dorsiflexão', categoria: 'flexibilidade', tipo: 'bilateral', d: 32, e: 38 }],
    criadoPor: uid,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
    ...extra,
  }
}

describe('pacientes e avaliações', () => {
  beforeEach(prepararClinicaDaAna)
  const caminho = 'clinicas/clinica-a/pacientes/p1'

  it('dona cadastra paciente com consentimento e registra avaliação', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertSucceeds(setDoc(doc(ana, caminho), dadosPaciente('ana')))
    await assertSucceeds(setDoc(doc(ana, caminho, 'avaliacoes', 'a1'), dadosAvaliacao('ana')))
    await assertSucceeds(getDoc(doc(ana, caminho, 'avaliacoes', 'a1')))
  })

  it('exige o consentimento LGPD no cadastro e impede alterá-lo depois', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(setDoc(doc(ana, caminho), dadosPaciente('ana', { consentimento: { aceito: false } })))
    await assertSucceeds(setDoc(doc(ana, caminho), dadosPaciente('ana')))
    await assertFails(updateDoc(doc(ana, caminho), { consentimento: { aceito: false }, atualizadoEm: serverTimestamp() }))
  })

  it('outra clínica não lê nem grava pacientes e avaliações da Ana', async () => {
    await assertSucceeds(setDoc(doc(fs(env.authenticatedContext('ana')), caminho), dadosPaciente('ana')))
    await assertSucceeds(setDoc(doc(fs(env.authenticatedContext('ana')), caminho, 'avaliacoes', 'a1'), dadosAvaliacao('ana')))
    const bruno = fs(env.authenticatedContext('bruno'))
    await assertFails(getDoc(doc(bruno, caminho)))
    await assertFails(getDoc(doc(bruno, caminho, 'avaliacoes', 'a1')))
    await assertFails(setDoc(doc(bruno, 'clinicas/clinica-a/pacientes/p2'), dadosPaciente('bruno')))
    await assertFails(updateDoc(doc(bruno, caminho), { nome: 'X', atualizadoEm: serverTimestamp() }))
  })

  it('recusa dados inválidos e exclusão direta de paciente', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(setDoc(doc(ana, caminho), dadosPaciente('ana', { nome: 'M' })))
    await assertFails(setDoc(doc(ana, caminho), dadosPaciente('ana', { cpf: '000' })))
    await assertFails(setDoc(doc(ana, caminho), dadosPaciente('ana', { nascimento: '12/06/1988' })))
    await assertSucceeds(setDoc(doc(ana, caminho), dadosPaciente('ana')))
    await assertFails(deleteDoc(doc(ana, caminho)))
    await assertFails(setDoc(doc(ana, caminho, 'avaliacoes', 'a2'), dadosAvaliacao('ana', { data: 'ontem' })))
  })
  it('registros avulsos de dor: membro grava e corrige; outra clínica não lê; valor fora de 0–10 é recusado', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    const reg = (extra: Record<string, unknown> = {}) => ({ valor: 4.5, data: '2026-03-01', local: 'joelhoD', obs: '', criadoPor: 'ana', criadoEm: serverTimestamp(), ...extra })
    await assertSucceeds(setDoc(doc(ana, caminho, 'registrosDor', 'r1'), reg()))
    await assertSucceeds(updateDoc(doc(ana, caminho, 'registrosDor', 'r1'), { valor: 3 }))
    await assertFails(setDoc(doc(ana, caminho, 'registrosDor', 'r2'), reg({ valor: 11 })))
    await assertFails(setDoc(doc(ana, caminho, 'registrosDor', 'r3'), reg({ data: '01/03/2026' })))
    await assertFails(setDoc(doc(ana, caminho, 'registrosDor', 'r4'), reg({ criadoPor: 'outro' })))
    await assertFails(getDoc(doc(fs(env.authenticatedContext('bruno')), caminho, 'registrosDor', 'r1')))
    await assertSucceeds(deleteDoc(doc(ana, caminho, 'registrosDor', 'r1')))
  })
})

function dadosSessao(uid: string, extra: Record<string, unknown> = {}) {
  return {
    pacienteId: 'p1',
    pacienteNome: 'Maria Teste',
    fisioId: uid,
    inicio: '2026-12-07T08:00',
    duracaoMin: 50,
    status: 'agendada',
    evolucaoTexto: '',
    prescricao: [],
    dorAntes: null,
    dorDepois: null,
    pse: null,
    criadoPor: uid,
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp(),
    ...extra,
  }
}

describe('sessões e planejamento', () => {
  beforeEach(async () => {
    await prepararClinicaDaAna()
    await setDoc(doc(fs(env.authenticatedContext('ana')), 'clinicas/clinica-a/pacientes/p1'), dadosPaciente('ana'))
  })
  const caminho = 'clinicas/clinica-a/sessoes/s1'

  it('agenda, registra evolução e marca como realizada', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertSucceeds(setDoc(doc(ana, caminho), dadosSessao('ana')))
    await assertSucceeds(
      updateDoc(doc(ana, caminho), {
        status: 'realizada',
        evolucaoTexto: 'Paciente evoluiu bem.',
        prescricao: [{ exercicio: 'Agachamento', series: 3, repeticoes: '12', carga: '10 kg', pse: 6, obs: '' }],
        dorAntes: 4,
        dorDepois: 2,
        pse: 6,
        atualizadoEm: serverTimestamp(),
      }),
    )
  })

  it('não agenda para paciente inexistente nem com dados inválidos', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(setDoc(doc(ana, caminho), dadosSessao('ana', { pacienteId: 'nao-existe' })))
    await assertFails(setDoc(doc(ana, caminho), dadosSessao('ana', { status: 'cancelada' })))
    await assertFails(setDoc(doc(ana, caminho), dadosSessao('ana', { inicio: '07/12/2026 08:00' })))
    await assertFails(setDoc(doc(ana, caminho), dadosSessao('ana', { dorAntes: 11 })))
    await assertFails(setDoc(doc(ana, caminho), dadosSessao('ana', { duracaoMin: 0 })))
  })

  it('só apaga sessão ainda agendada', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await setDoc(doc(ana, caminho), dadosSessao('ana'))
    await setDoc(doc(ana, 'clinicas/clinica-a/sessoes/s2'), dadosSessao('ana', { status: 'realizada' }))
    await assertSucceeds(deleteDoc(doc(ana, caminho)))
    await assertFails(deleteDoc(doc(ana, 'clinicas/clinica-a/sessoes/s2')))
  })

  it('outra clínica não vê nem altera sessões e planejamento', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await setDoc(doc(ana, caminho), dadosSessao('ana'))
    const plan = 'clinicas/clinica-a/pacientes/p1/planejamento/atual'
    await assertSucceeds(setDoc(doc(ana, plan), { metaCurto: 'Reduzir dor', metaMedio: '', metaLongo: '', fases: [], atualizadoPor: 'ana', atualizadoEm: serverTimestamp() }))
    const bruno = fs(env.authenticatedContext('bruno'))
    await assertFails(getDoc(doc(bruno, caminho)))
    await assertFails(updateDoc(doc(bruno, caminho), { status: 'realizada', atualizadoEm: serverTimestamp() }))
    await assertFails(getDoc(doc(bruno, plan)))
  })
})

describe('financeiro', () => {
  const C = 'clinicas/clinica-a'
  beforeEach(async () => {
    await prepararClinicaDaAna()
    await setDoc(doc(fs(env.authenticatedContext('ana')), `${C}/pacientes/p1`), dadosPaciente('ana'))
  })
  const pacote = (extra: Record<string, unknown> = {}) => ({
    pacienteId: 'p1', pacienteNome: 'Maria Teste', descricao: '12 sessões', valorTotalCentavos: 204_000, qtdSessoes: 12, dataVenda: '2026-11-18',
    criadoPor: 'ana', criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(), ...extra,
  })
  const pagamento = (extra: Record<string, unknown> = {}) => ({
    pacienteId: 'p1', pacienteNome: 'Maria Teste', pacoteId: 'pac1', data: '2026-11-18', valorCentavos: 102_000, forma: 'pix', obs: '',
    criadoPor: 'ana', criadoEm: serverTimestamp(), ...extra,
  })
  const despesa = (extra: Record<string, unknown> = {}) => ({
    data: '2026-11-05', descricao: 'Aluguel da sala', categoria: 'Aluguel', valorCentavos: 150_000,
    criadoPor: 'ana', criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp(), ...extra,
  })
  const fechamento = (mes: string) => ({ mes, resumo: { realizadoCentavos: 0 }, automatico: false, fechadoPor: 'ana', fechadoEm: serverTimestamp() })

  it('dona registra pacote, pagamento e despesa', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertSucceeds(setDoc(doc(ana, `${C}/pacotes/pac1`), pacote()))
    await assertSucceeds(setDoc(doc(ana, `${C}/pagamentos/pg1`), pagamento()))
    await assertSucceeds(setDoc(doc(ana, `${C}/despesas/d1`), despesa()))
    await assertSucceeds(setDoc(doc(ana, `${C}/sessoes/s1`), dadosSessao('ana', { pacienteId: 'p1', pacoteId: 'pac1', valorSessaoCentavos: 17_000, comissaoPct: 40 })))
  })

  it('outra clínica não vê nem grava o financeiro', async () => {
    await setDoc(doc(fs(env.authenticatedContext('ana')), `${C}/pacotes/pac1`), pacote())
    const bruno = fs(env.authenticatedContext('bruno'))
    await assertFails(getDoc(doc(bruno, `${C}/pacotes/pac1`)))
    await assertFails(setDoc(doc(bruno, `${C}/despesas/d1`), despesa({ criadoPor: 'bruno' })))
    await assertFails(setDoc(doc(bruno, `${C}/fechamentos/2026-11`), { ...fechamento('2026-11'), fechadoPor: 'bruno' }))
  })

  it('recusa valores inválidos', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await assertFails(setDoc(doc(ana, `${C}/pacotes/x`), pacote({ valorTotalCentavos: 2040.5 })))
    await assertFails(setDoc(doc(ana, `${C}/pacotes/x`), pacote({ qtdSessoes: 0 })))
    await assertFails(setDoc(doc(ana, `${C}/pacotes/x`), pacote({ pacienteId: 'nao-existe' })))
    await assertFails(setDoc(doc(ana, `${C}/pagamentos/x`), pagamento({ valorCentavos: 0 })))
    await assertFails(setDoc(doc(ana, `${C}/pagamentos/x`), pagamento({ forma: 'cheque-voador' })))
    await assertFails(setDoc(doc(ana, `${C}/despesas/x`), despesa({ valorCentavos: -10 })))
    await assertFails(setDoc(doc(ana, `${C}/sessoes/x`), dadosSessao('ana', { comissaoPct: 120 })))
  })

  it('mês fechado trava o financeiro, mas a evolução continua editável', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    await setDoc(doc(ana, `${C}/sessoes/s1`), dadosSessao('ana', { inicio: '2026-11-20T08:00', status: 'realizada', valorSessaoCentavos: 17_000 }))
    await setDoc(doc(ana, `${C}/despesas/d1`), despesa())
    await assertSucceeds(setDoc(doc(ana, `${C}/fechamentos/2026-11`), fechamento('2026-11')))

    await assertFails(updateDoc(doc(ana, `${C}/sessoes/s1`), { status: 'falta_nao_cobrada', atualizadoEm: serverTimestamp() }))
    await assertFails(updateDoc(doc(ana, `${C}/sessoes/s1`), { valorSessaoCentavos: 1, atualizadoEm: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(ana, `${C}/sessoes/s1`), { evolucaoTexto: 'Complemento', atualizadoEm: serverTimestamp() }))
    await assertFails(setDoc(doc(ana, `${C}/pagamentos/pg2`), pagamento({ data: '2026-11-30' })))
    await assertFails(setDoc(doc(ana, `${C}/despesas/d2`), despesa({ data: '2026-11-10' })))
    await assertFails(deleteDoc(doc(ana, `${C}/despesas/d1`)))
    await assertSucceeds(setDoc(doc(ana, `${C}/despesas/d3`), despesa({ data: '2026-12-05' })))

    // Despesa fixa que começou em mês fechado: só pode ser encerrada.
    const fixa = { descricao: 'Aluguel', categoria: 'Aluguel', valorCentavos: 150_000, diaVencimento: 5, inicioMes: '2026-11', fimMes: null, criadoPor: 'ana', criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() }
    await assertFails(setDoc(doc(ana, `${C}/despesasFixas/f1`), fixa))
    await assertSucceeds(setDoc(doc(ana, `${C}/despesasFixas/f2`), { ...fixa, inicioMes: '2026-12' }))
    await assertFails(setDoc(doc(ana, `${C}/despesasFixas/f3`), { ...fixa, inicioMes: '2026-12', fimMes: '2026-10' }))
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(fs(ctx), `${C}/despesasFixas/f1`), { ...fixa, atualizadoEm: new Date() }))
    await assertFails(updateDoc(doc(ana, `${C}/despesasFixas/f1`), { valorCentavos: 1, atualizadoEm: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(ana, `${C}/despesasFixas/f1`), { fimMes: '2026-12', atualizadoEm: serverTimestamp() }))
    await assertFails(deleteDoc(doc(ana, `${C}/despesasFixas/f1`)))
    await assertFails(getDoc(doc(fs(env.authenticatedContext('bruno')), `${C}/despesasFixas/f2`)))

    // Fechamento não é editado; reabrir (apagar) libera de novo.
    await assertFails(updateDoc(doc(ana, `${C}/fechamentos/2026-11`), { resumo: {} }))
    await assertSucceeds(deleteDoc(doc(ana, `${C}/fechamentos/2026-11`)))
    await assertSucceeds(deleteDoc(doc(ana, `${C}/despesas/d1`)))
  })

  it('pagamentos de comissão: só a dona lança; o fisio vê só os próprios; mês fechado trava', async () => {
    const ana = fs(env.authenticatedContext('ana'))
    const lote = writeBatch(ana)
    for (const uid of ['carla', 'dani']) {
      lote.set(doc(ana, `${C}/membros/${uid}`), { papel: 'fisio', nome: uid, email: `${uid}@teste.com`, comissaoPct: 40, ativo: true, criadoEm: serverTimestamp() })
      lote.set(doc(ana, `usuarios/${uid}`), { clinicaId: 'clinica-a', nome: uid, email: `${uid}@teste.com`, criadoEm: serverTimestamp() })
    }
    await lote.commit()
    const pc = (extra: Record<string, unknown> = {}) => ({ fisioId: 'carla', data: '2026-11-30', valorCentavos: 40_800, obs: '', criadoPor: 'ana', criadoEm: serverTimestamp(), ...extra })

    await assertSucceeds(setDoc(doc(ana, `${C}/pagamentosComissao/pc1`), pc()))
    await assertSucceeds(setDoc(doc(ana, `${C}/pagamentosComissao/pc2`), pc({ fisioId: 'dani' })))
    await assertFails(setDoc(doc(ana, `${C}/pagamentosComissao/x`), pc({ valorCentavos: 0 })))
    await assertFails(setDoc(doc(ana, `${C}/pagamentosComissao/x`), pc({ extra: 1 })))
    await assertFails(updateDoc(doc(ana, `${C}/pagamentosComissao/pc1`), { valorCentavos: 1 }))

    const carla = fs(env.authenticatedContext('carla'))
    await assertSucceeds(getDoc(doc(carla, `${C}/pagamentosComissao/pc1`)))
    await assertFails(getDoc(doc(carla, `${C}/pagamentosComissao/pc2`)))
    await assertFails(setDoc(doc(carla, `${C}/pagamentosComissao/x`), pc({ criadoPor: 'carla' })))
    await assertFails(getDoc(doc(fs(env.authenticatedContext('bruno')), `${C}/pagamentosComissao/pc1`)))

    await setDoc(doc(ana, `${C}/fechamentos/2026-11`), fechamento('2026-11'))
    await assertFails(setDoc(doc(ana, `${C}/pagamentosComissao/pc3`), pc({ data: '2026-11-15' })))
    await assertFails(deleteDoc(doc(ana, `${C}/pagamentosComissao/pc1`)))
    await assertSucceeds(setDoc(doc(ana, `${C}/pagamentosComissao/pc4`), pc({ data: '2026-12-05' })))
    await assertSucceeds(deleteDoc(doc(ana, `${C}/pagamentosComissao/pc4`)))
  })
})

describe('logo (arquivos)', () => {
  beforeEach(async () => {
    await prepararClinicaDaAna()
    await definirPlano('personalizado')
  })
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

  it('dona envia logo PNG', async () => {
    await assertSucceeds(uploadBytes(ref(st(env.authenticatedContext('ana')), 'clinicas/clinica-a/logo/logo'), png, { contentType: 'image/png' }))
  })

  it('no plano Essencial não há envio de logo', async () => {
    await definirPlano('essencial')
    await assertFails(uploadBytes(ref(st(env.authenticatedContext('ana')), 'clinicas/clinica-a/logo/logo'), png, { contentType: 'image/png' }))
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
