import { describe, expect, it } from 'vitest'
import { BIBLIOTECA_PADRAO, montarBiblioteca, referenciasDo } from './biblioteca'
import { examesPreenchidos, novaAvaliacao, resultadoVazio } from './modelos'
import type { DefinicaoTeste } from './tipos'

const dorsi = BIBLIOTECA_PADRAO.find((t) => t.nome === 'Dorsiflexão de Tornozelo')!
const proprio: DefinicaoTeste = { id: 'abc', nome: 'Salto vertical', categoria: 'funcional', regiao: 'x', tipo: 'unico', unidade: 'cm', faixaRisco: '< 20 cm' }

describe('biblioteca da clínica', () => {
  it('aplica a referência e a faixa de risco da clínica a um teste padrão', () => {
    const b = montarBiblioteca([], [{ id: dorsi.id, referencia: '> 40°', faixaRisco: '< 35°' }])
    const t = b.find((x) => x.id === dorsi.id)!
    expect(t.referencia).toBe('> 40°')
    expect(t.faixaRisco).toBe('< 35°')
  })

  it('a clínica pode apagar a referência padrão', () => {
    const b = montarBiblioteca([], [{ id: dorsi.id, referencia: '', faixaRisco: '' }])
    expect(referenciasDo({ testeId: dorsi.id }, b)).toEqual({ referencia: '', faixaRisco: '' })
  })

  it('arquivados ficam de fora, a não ser que se peça', () => {
    const arq = { ...proprio, arquivado: true }
    expect(montarBiblioteca([arq], []).some((x) => x.id === 'abc')).toBe(false)
    expect(montarBiblioteca([arq], [], true).some((x) => x.id === 'abc')).toBe(true)
  })

  it('o relatório usa a biblioteca atual; se o teste sumiu, a cópia guardada', () => {
    const b = montarBiblioteca([proprio], [])
    expect(referenciasDo({ testeId: 'abc', faixaRisco: 'antiga' }, b).faixaRisco).toBe('< 20 cm')
    expect(referenciasDo({ testeId: 'sumiu', referencia: 'guardada' }, b).referencia).toBe('guardada')
  })

  it('o resultado guarda uma cópia da referência', () => {
    expect(resultadoVazio(proprio).faixaRisco).toBe('< 20 cm')
  })
})

describe('exames e diagnóstico', () => {
  it('descarta exames em branco', () => {
    expect(examesPreenchidos([{ tipo: ' ', data: '', resultado: '' }, { tipo: 'RM joelho', data: '2026-11-01', resultado: '' }])).toEqual([
      { tipo: 'RM joelho', data: '2026-11-01', resultado: '' },
    ])
  })

  it('reavaliação começa com exames e diagnóstico em branco', () => {
    const anterior = { ...novaAvaliacao('2026-10-01'), id: 'a1', diagnostico: 'x', examesComplementares: [{ tipo: 'RX', data: '', resultado: 'ok' }] }
    const nova = novaAvaliacao('2026-12-01', anterior)
    expect(nova.diagnostico).toBe('')
    expect(nova.examesComplementares).toEqual([])
  })
})
