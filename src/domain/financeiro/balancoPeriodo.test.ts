import { describe, expect, it } from 'vitest'
import { chavePeriodo, deslocarPeriodo, gerarBalancoPeriodo, lerChavePeriodo, mesesDoPeriodo, periodoDoMes } from './balancoPeriodo'
import type { RelatorioMensal } from './relatorioMensal'

function rel(mes: string, x: Partial<RelatorioMensal> = {}): RelatorioMensal {
  return {
    mes,
    vendidoCentavos: 0,
    realizadoCentavos: 0,
    sessoesRealizadas: 0,
    faltasCobradas: 0,
    recebidoCentavos: 0,
    despesasCentavos: 0,
    despesasFixasCentavos: 0,
    despesasVariaveisCentavos: 0,
    saldoCaixaCentavos: 0,
    aReceberCentavos: 0,
    comissoesCentavos: 0,
    avulsasSemValor: 0,
    porFisio: [],
    despesasPorCategoria: [],
    ...x,
  }
}

describe('períodos', () => {
  it('acha o trimestre, o semestre e o ano de um mês', () => {
    expect(periodoDoMes('trimestre', '2026-11')).toEqual({ tipo: 'trimestre', ano: 2026, n: 4 })
    expect(periodoDoMes('semestre', '2026-06')).toEqual({ tipo: 'semestre', ano: 2026, n: 1 })
    expect(periodoDoMes('ano', '2026-03')).toEqual({ tipo: 'ano', ano: 2026, n: 1 })
    expect(mesesDoPeriodo({ tipo: 'trimestre', ano: 2026, n: 2 })).toEqual(['2026-04', '2026-05', '2026-06'])
    expect(mesesDoPeriodo({ tipo: 'ano', ano: 2026, n: 1 })).toHaveLength(12)
  })

  it('anda para trás e para frente virando o ano', () => {
    expect(deslocarPeriodo({ tipo: 'trimestre', ano: 2026, n: 1 }, -1)).toEqual({ tipo: 'trimestre', ano: 2025, n: 4 })
    expect(deslocarPeriodo({ tipo: 'semestre', ano: 2026, n: 2 }, 1)).toEqual({ tipo: 'semestre', ano: 2027, n: 1 })
    expect(deslocarPeriodo({ tipo: 'ano', ano: 2026, n: 1 }, -1)).toEqual({ tipo: 'ano', ano: 2025, n: 1 })
  })

  it('lê e escreve a chave da URL', () => {
    for (const p of [{ tipo: 'mes', ano: 2026, n: 12 }, { tipo: 'trimestre', ano: 2026, n: 4 }, { tipo: 'semestre', ano: 2026, n: 2 }, { tipo: 'ano', ano: 2026, n: 1 }] as const) {
      expect(lerChavePeriodo(p.tipo, chavePeriodo(p))).toEqual(p)
    }
    expect(lerChavePeriodo('trimestre', '2026-S1')).toBeNull()
    expect(lerChavePeriodo('mes', '2026-13')).toBeNull()
  })
})

describe('balanço do período', () => {
  it('soma os meses, junta comissões por fisio e deixa meses futuros de fora', () => {
    const rels: Record<string, RelatorioMensal> = {
      '2026-10': rel('2026-10', {
        realizadoCentavos: 102000,
        recebidoCentavos: 204000,
        despesasCentavos: 50000,
        despesasFixasCentavos: 30000,
        despesasVariaveisCentavos: 20000,
        aReceberCentavos: 0,
        sessoesRealizadas: 6,
        comissoesCentavos: 40800,
        porFisio: [{ fisioId: 'ana', sessoesRealizadas: 6, faltasCobradas: 0, faturamentoCentavos: 102000, comissaoCentavos: 40800 }],
        despesasPorCategoria: [{ categoria: 'Aluguel', valorCentavos: 30000 }, { categoria: 'Material', valorCentavos: 20000 }],
      }),
      '2026-11': rel('2026-11', {
        realizadoCentavos: 102000,
        vendidoCentavos: 300000,
        recebidoCentavos: 100000,
        despesasCentavos: 30000,
        aReceberCentavos: 200000,
        sessoesRealizadas: 5,
        faltasCobradas: 1,
        comissoesCentavos: 40800,
        // fechamento antigo, sem separar fixas/variáveis
        despesasFixasCentavos: undefined as unknown as number,
        despesasVariaveisCentavos: undefined as unknown as number,
        porFisio: [{ fisioId: 'ana', sessoesRealizadas: 5, faltasCobradas: 1, faturamentoCentavos: 102000, comissaoCentavos: 40800 }],
        despesasPorCategoria: [{ categoria: 'Aluguel', valorCentavos: 30000 }],
      }),
    }
    const b = gerarBalancoPeriodo({ tipo: 'trimestre', ano: 2026, n: 4 }, '2026-11', (m) => ({ rel: rels[m], fechado: m === '2026-10' }))

    expect(b.meses.map((m) => m.rel?.mes ?? null)).toEqual(['2026-10', '2026-11', null])
    expect(b.mesesContados).toBe(2)
    expect(b.mesesFechados).toBe(1)
    expect(b.total.realizadoCentavos).toBe(204000)
    expect(b.total.vendidoCentavos).toBe(300000)
    expect(b.total.recebidoCentavos).toBe(304000)
    expect(b.total.despesasCentavos).toBe(80000)
    expect(b.total.despesasFixasCentavos).toBe(30000)
    expect(b.total.despesasVariaveisCentavos).toBe(50000)
    expect(b.total.saldoCaixaCentavos).toBe(224000)
    // "a receber" é um saldo: vale o do último mês, não a soma
    expect(b.total.aReceberCentavos).toBe(200000)
    expect(b.total.porFisio).toEqual([{ fisioId: 'ana', sessoesRealizadas: 11, faltasCobradas: 1, faturamentoCentavos: 204000, comissaoCentavos: 81600 }])
    expect(b.total.despesasPorCategoria).toEqual([{ categoria: 'Aluguel', valorCentavos: 60000 }, { categoria: 'Material', valorCentavos: 20000 }])
  })

  it('período todo no futuro fica zerado', () => {
    const b = gerarBalancoPeriodo({ tipo: 'ano', ano: 2027, n: 1 }, '2026-12', () => {
      throw new Error('não deveria calcular')
    })
    expect(b.mesesContados).toBe(0)
    expect(b.total.realizadoCentavos).toBe(0)
    expect(b.total.aReceberCentavos).toBe(0)
  })
})
