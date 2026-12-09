import { describe, expect, it } from 'vitest'
import { BIBLIOTECA_PADRAO } from './biblioteca'
import { diferencaDoTeste, foraDaFaixa } from './calculos'
import { novaAvaliacao, resultadoVazio } from './modelos'
import type { Avaliacao } from './tipos'

const def = (nome: string) => BIBLIOTECA_PADRAO.find((t) => t.nome === nome)!

describe('CMJ / Squat Jump', () => {
  const cmj = resultadoVazio(def('CMJ / Squat Jump'))

  it('tem dois campos (CMJ e SJ) e diferença = (CMJ − SJ) / SJ', () => {
    expect(cmj.campos).toEqual(['CMJ', 'Squat Jump (SJ)'])
    expect(diferencaDoTeste({ ...cmj, d: 40, e: 35 })?.deficitPct).toBe(14.3)
  })

  it('fica OK entre 10% e 20% e em alerta abaixo de 10% ou acima de 20%', () => {
    expect(diferencaDoTeste({ ...cmj, d: 33, e: 30 })?.alerta).toBe(false) // 10%
    expect(diferencaDoTeste({ ...cmj, d: 36, e: 30 })?.alerta).toBe(false) // 20%
    expect(diferencaDoTeste({ ...cmj, d: 32, e: 30 })?.alerta).toBe(true) // 6,7%
    expect(diferencaDoTeste({ ...cmj, d: 37, e: 30 })?.alerta).toBe(true) // 23,3%
    expect(diferencaDoTeste({ ...cmj, d: 28, e: 30 })?.alerta).toBe(true) // negativo
  })

  it('os outros testes continuam com alerta acima de 10% de déficit', () => {
    const dorsi = resultadoVazio(def('Dorsiflexão de Tornozelo'))
    expect(diferencaDoTeste({ ...dorsi, d: 40, e: 35 })?.alerta).toBe(true) // 12,5%
    expect(diferencaDoTeste({ ...dorsi, d: 40, e: 37 })?.alerta).toBe(false) // 7,5%
    expect(foraDaFaixa(10.5)).toBe(true)
  })
})

describe('outros ajustes', () => {
  it('Knee Extension Prone virou valor único em graus', () => {
    expect(def('Knee Extension Prone')).toMatchObject({ tipo: 'unico', unidade: '°' })
  })

  it('Ponte pélvica isométrica: segundos por lado, queda pélvica e o mesmo id de antes', () => {
    const ponte = def('Ponte Pélvica Unilateral Isométrica')
    expect(ponte).toMatchObject({ id: 'pad-funcional-ponte-pelvica-unilateral', tipo: 'bilateral', unidade: 's' })
    expect(ponte.escalaLado?.opcoes).toEqual(['Não', 'Leve', 'Moderada', 'Acentuada'])
  })

  it('a reavaliação usa o formato novo dos testes padrão', () => {
    const anterior = {
      id: 'a', data: '2026-11-01', tipo: 'inicial', anamnese: {}, esporte: {}, exameFisico: '', pesoKg: null, alturaCm: null,
      testes: [{ testeId: def('Knee Extension Prone').id, nome: 'Knee Extension Prone', categoria: 'flexibilidade', tipo: 'bilateral', unidade: '°', d: 10, e: 12, referencia: 'ref da clínica' }],
    } as unknown as Avaliacao
    const [t] = novaAvaliacao('2026-12-01', anterior).testes
    expect(t).toMatchObject({ tipo: 'unico', referencia: 'ref da clínica' })
    expect(t.d).toBeUndefined()
  })
})
