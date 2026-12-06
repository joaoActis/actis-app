import { describe, expect, it } from 'vitest'
import { cargaDaSessao, cargaPorSemana, faseNaData, gerarSerie, posicionarNoDia } from './calculos'
import { adicionarMeses, diaDaSemana, diasDaSemana, gradeDoMes, inicioDaSemana, somarMinutos } from './datas'
import type { SessaoAgenda } from './tipos'

describe('datas', () => {
  it('semana começa na segunda-feira', () => {
    expect(diaDaSemana('2026-12-06')).toBe(0) // domingo
    expect(inicioDaSemana('2026-12-06')).toBe('2026-11-30')
    expect(inicioDaSemana('2026-12-07')).toBe('2026-12-07')
    expect(diasDaSemana('2026-12-09')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  })

  it('grade do mês cobre todas as semanas', () => {
    const grade = gradeDoMes('2026-12')
    expect(grade[0][0]).toBe('2026-11-30')
    expect(grade.at(-1)!.at(-1)! >= '2026-12-31').toBe(true)
    expect(grade.every((s) => s.length === 7)).toBe(true)
  })

  it('virada de mês, ano e meia-noite', () => {
    expect(adicionarMeses('2026-12', 1)).toBe('2027-01')
    expect(adicionarMeses('2026-01', -1)).toBe('2025-12')
    expect(somarMinutos('2026-12-31T23:30', 50)).toBe('2027-01-01T00:20')
  })
})

describe('série de sessões', () => {
  it('12 sessões seg/qua/sex a partir de uma quarta → termina em 4 semanas', () => {
    const serie = gerarSerie('2026-11-18', [1, 3, 5], '08:00', 12)
    expect(serie).toHaveLength(12)
    expect(serie[0]).toBe('2026-11-18T08:00')
    expect(serie[1]).toBe('2026-11-20T08:00')
    expect(serie[2]).toBe('2026-11-23T08:00')
    expect(serie.at(-1)).toBe('2026-12-14T08:00')
  })

  it('recusa série sem dias ou com quantidade inválida', () => {
    expect(() => gerarSerie('2026-11-18', [], '08:00', 5)).toThrow()
    expect(() => gerarSerie('2026-11-18', [1], '08:00', 0)).toThrow()
    expect(() => gerarSerie('2026-11-18', [1], '08:00', 61)).toThrow()
  })
})

const sessao = (inicio: string, extra: Partial<SessaoAgenda> = {}): SessaoAgenda => ({
  id: inicio, pacienteId: 'p', pacienteNome: 'P', fisioId: 'f', inicio, duracaoMin: 50, status: 'realizada',
  evolucaoTexto: '', prescricao: [], dorAntes: null, dorDepois: null, pse: null, ...extra,
})

describe('carga', () => {
  it('PSE 7 × 50 min = 350 UA', () => {
    expect(cargaDaSessao(7, 50)).toBe(350)
    expect(cargaDaSessao(null, 50)).toBeNull()
  })

  it('soma por semana apenas sessões realizadas com PSE', () => {
    const r = cargaPorSemana([
      sessao('2026-12-07T08:00', { pse: 6 }),
      sessao('2026-12-09T08:00', { pse: 8 }),
      sessao('2026-12-11T08:00', { pse: 5, status: 'falta_cobrada' }),
      sessao('2026-12-14T08:00', { pse: 4, duracaoMin: 60 }),
      sessao('2026-12-16T08:00'),
    ])
    expect(r).toEqual([
      { semana: '2026-12-07', carga: 700, sessoes: 2 },
      { semana: '2026-12-14', carga: 240, sessoes: 1 },
    ])
  })
})

describe('planejamento e posicionamento', () => {
  it('encontra a fase vigente na data', () => {
    const fases = [{ id: '1', nome: 'Controle da dor', inicio: '2026-12-01', fim: '2026-12-14', objetivos: '' }]
    expect(faseNaData(fases, '2026-12-10')?.nome).toBe('Controle da dor')
    expect(faseNaData(fases, '2026-12-15')).toBeUndefined()
  })

  it('coloca sessões sobrepostas lado a lado', () => {
    const r = posicionarNoDia([sessao('2026-12-07T08:00'), sessao('2026-12-07T08:30'), sessao('2026-12-07T10:00')])
    expect(r.map((x) => [x.evento.inicio.slice(11), x.coluna, x.colunas])).toEqual([
      ['08:00', 0, 2],
      ['08:30', 1, 2],
      ['10:00', 0, 1],
    ])
  })
})
