import { describe, expect, it } from 'vitest'
import { cvPct, desvioPadrao, faixaAcwr, serieCarga, serieDor, TODOS_LOCAIS_DOR } from './monitoramento'

const sessao = (data: string, pse: number, min: number) => ({ inicio: `${data}T08:00`, pse, duracaoMin: min })

describe('estatística', () => {
  it('desvio-padrão amostral e %CV', () => {
    expect(desvioPadrao([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3)
    expect(cvPct([10, 10])).toBe(0)
    expect(cvPct([5])).toBeNull()
    expect(cvPct([0, 0, 0])).toBeNull()
  })
})

describe('serieCarga', () => {
  it('soma a carga do dia e faz o PSE ponderado pela duração', () => {
    const s = serieCarga([sessao('2026-03-02', 6, 60), sessao('2026-03-02', 3, 30)], '2026-03-02')
    expect(s).toHaveLength(1)
    expect(s[0].carga).toBe(450)
    expect(s[0].pse).toBe(5) // (6×60 + 3×30) / 90
    expect(s[0].sessoes).toBe(2)
  })

  it('preenche dias de descanso com 0 e calcula médias, %CV e ACWR', () => {
    // 300 UA em dias alternados por 20 dias: 10 treinos.
    const sessoes = Array.from({ length: 10 }, (_, i) => sessao(`2026-03-${String(1 + i * 2).padStart(2, '0')}`, 5, 60))
    const s = serieCarga(sessoes, '2026-03-20')
    expect(s).toHaveLength(20)
    expect(s[1].carga).toBe(0)
    expect(s[5].mm7).toBeNull() // janela de 7 dias ainda incompleta
    expect(s[6].mm7).toBeCloseTo((300 * 4) / 7, 1) // dias 1,3,5,7
    expect(s[18].acwr).toBeNull()
    expect(s[19].mm20).toBe(150)
    // últimos 7 dias (14–20): treinos nos dias 15, 17, 19 → 900 / 7
    expect(s[19].mm7).toBeCloseTo(900 / 7, 1)
    expect(s[19].acwr).toBeCloseTo(900 / 7 / 150, 2)
    expect(s[19].cv7).toBeGreaterThan(0)
    expect(s[19].pseMm7).toBe(5)
  })

  it('ignora sessões sem PSE ou duração e devolve vazio sem dados', () => {
    expect(serieCarga([{ inicio: '2026-03-01T08:00', pse: null, duracaoMin: 60 }], '2026-03-05')).toEqual([])
  })

  it('faixas do ACWR', () => {
    expect(faixaAcwr(0.7)).toBe('reduzida')
    expect(faixaAcwr(1.3)).toBe('controlada')
    expect(faixaAcwr(1.4)).toBe('atencao')
    expect(faixaAcwr(1.6)).toBe('risco')
  })
})

describe('serieDor', () => {
  const regs = [
    { data: '2026-03-01', valor: 6, local: 'joelhoD' },
    { data: '2026-03-01', valor: 4, local: 'joelhoD' },
    { data: '2026-03-03', valor: 2, local: 'joelhoD' },
    { data: '2026-03-03', valor: 8, local: 'lombar' },
    { data: '2026-03-20', valor: 1, local: 'joelhoD' },
  ]
  it('média do dia, média e %CV de 7 dias só com dias registrados', () => {
    const s = serieDor(regs, 'joelhoD')
    expect(s.map((p) => p.valor)).toEqual([5, 2, 1])
    expect(s[1].media7).toBe(3.5)
    expect(s[1].cv7).toBeCloseTo((desvioPadrao([5, 2]) / 3.5) * 100, 1)
    expect(s[2].media7).toBe(1) // 01 e 03 já saíram da janela
    expect(s[2].cv7).toBeNull()
  })
  it('sem filtro junta todos os locais', () => {
    expect(serieDor(regs).find((p) => p.data === '2026-03-03')?.valor).toBe(5)
  })
  it('tem os 42 locais pedidos', () => {
    expect(TODOS_LOCAIS_DOR).toHaveLength(42)
    expect(new Set(TODOS_LOCAIS_DOR).size).toBe(42)
  })
})
