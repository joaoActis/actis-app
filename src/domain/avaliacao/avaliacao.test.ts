import { describe, expect, it } from 'vitest'
import { BIBLIOTECA_PADRAO } from './biblioteca'
import { assimetria, classificacaoImc, idadeEm, imc, serieDoTeste, testesComHistorico } from './calculos'
import type { Avaliacao, ResultadoTeste } from './tipos'

describe('idade e IMC', () => {
  it('idade considera se já fez aniversário no ano', () => {
    expect(idadeEm('1988-06-12', '2026-06-11')).toBe(37)
    expect(idadeEm('1988-06-12', '2026-06-12')).toBe(38)
  })

  it('IMC e classificação', () => {
    expect(imc(62, 165)).toBe(22.8)
    expect(classificacaoImc(22.8)).toBe('Peso adequado')
    expect(classificacaoImc(31)).toBe('Obesidade grau I')
    expect(imc(null, 165)).toBeNull()
  })
})

describe('assimetria entre lados', () => {
  it('Single Hop 142 × 158 cm → déficit 10,1% no lado direito, com alerta', () => {
    expect(assimetria(142, 158)).toEqual({ diferenca: 16, deficitPct: 10.1, ladoPior: 'D', alerta: true })
  })

  it('Triple Hop 398 × 421 cm → 5,5%, sem alerta', () => {
    expect(assimetria(398, 421)).toMatchObject({ deficitPct: 5.5, alerta: false })
  })

  it('dorsiflexão 32° × 38° → lado direito pior', () => {
    expect(assimetria(32, 38)).toMatchObject({ diferenca: 6, ladoPior: 'D' })
  })

  it('em teste de tempo, o lado mais lento é o pior', () => {
    expect(assimetria(5.5, 5.0, 'menor')).toMatchObject({ ladoPior: 'D', deficitPct: 9.1 })
  })

  it('sem os dois lados não há cálculo; lados iguais não têm lado pior', () => {
    expect(assimetria(40, null)).toBeNull()
    expect(assimetria(40, 40)).toMatchObject({ deficitPct: 0, ladoPior: null })
  })
})

describe('evolução ao longo do tempo', () => {
  const dorsi = (d: number | null, e: number | null): ResultadoTeste => ({
    testeId: 'dorsi', nome: 'Dorsiflexão de Tornozelo', categoria: 'flexibilidade', tipo: 'bilateral', unidade: '°', d, e,
  })
  const base = { tipo: 'reavaliacao' as const, anamnese: {} as Avaliacao['anamnese'], esporte: {} as Avaliacao['esporte'], exameFisico: '', pesoKg: null, alturaCm: null }
  const avaliacoes: Avaliacao[] = [
    { ...base, id: 'b', data: '2026-04-05', testes: [dorsi(38, 40)] },
    { ...base, id: 'a', data: '2026-03-05', testes: [dorsi(32, 38)] },
    { ...base, id: 'c', data: '2026-05-05', testes: [] },
  ]

  it('série em ordem de data, com D, E e déficit', () => {
    expect(serieDoTeste(avaliacoes, 'dorsi')).toEqual([
      { data: '2026-03-05', d: 32, e: 38, deficitPct: 15.8 },
      { data: '2026-04-05', d: 38, e: 40, deficitPct: 5 },
    ])
  })

  it('lista apenas testes numéricos com valores', () => {
    expect(testesComHistorico(avaliacoes).map((t) => t.testeId)).toEqual(['dorsi'])
  })
})

describe('biblioteca padrão', () => {
  it('ids únicos e todos os testes numéricos com unidade', () => {
    const ids = BIBLIOTECA_PADRAO.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of BIBLIOTECA_PADRAO) if (t.tipo !== 'qualitativo') expect(t.unidade, t.nome).toBeTruthy()
  })

  it('inclui a dorsiflexão de tornozelo bilateral em graus', () => {
    expect(BIBLIOTECA_PADRAO.find((t) => t.nome === 'Dorsiflexão de Tornozelo')).toMatchObject({ tipo: 'bilateral', unidade: '°' })
  })
})
