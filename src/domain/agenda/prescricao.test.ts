import { describe, expect, it } from 'vitest'
import { blocosDeItensAntigos, contarExercicios, copiarBlocos, limparPrescricao, mover, prescricaoDaSessao, temPrescricao } from './prescricao'

const antigo = [
  { exercicio: 'Leg press', series: 4, repeticoes: '8', carga: '94 kg', pse: 7, obs: '' },
  { exercicio: 'Ponte', series: 3, repeticoes: '12', carga: 'elástico vermelho', pse: null, obs: 'segurar 2 s' },
  { exercicio: '  ', series: null, repeticoes: '', carga: '', pse: null, obs: '' },
]

describe('prescrição em blocos', () => {
  it('converte a prescrição antiga num bloco, sem perder carga em texto nem observação', () => {
    const [b] = blocosDeItensAntigos(antigo, 'Prescrição')
    expect(b.nome).toBe('Prescrição')
    expect(b.exercicios).toHaveLength(2)
    expect(b.exercicios[0]).toMatchObject({ nome: 'Leg press', series: 4, repeticoes: '8', cargaKg: 94 })
    expect(b.exercicios[1]).toMatchObject({ nome: 'Ponte (elástico vermelho; segurar 2 s)', cargaKg: null })
  })

  it('usa os blocos novos quando existem', () => {
    const p = prescricaoDaSessao({ prescricao: antigo, prescricaoBlocos: [{ id: 'b', nome: 'Força', exercicios: [] }], prescricaoModo: 'texto', prescricaoTexto: 'x' }, '')
    expect(p.blocos[0].nome).toBe('Força')
    expect(p.modo).toBe('texto')
  })

  it('ao salvar, descarta exercícios sem nome e blocos vazios', () => {
    const limpa = limparPrescricao({
      modo: 'blocos',
      texto: '  ',
      blocos: [
        { id: '1', nome: ' Mobilidade ', exercicios: [{ id: 'a', nome: 'Tornozelo', series: 2, repeticoes: '15 ', cargaKg: 0 }, { id: 'b', nome: '', series: null, repeticoes: '', cargaKg: null }] },
        { id: '2', nome: 'Vazio', exercicios: [{ id: 'c', nome: ' ', series: null, repeticoes: '', cargaKg: null }] },
      ],
    })
    expect(limpa.blocos).toHaveLength(1)
    expect(limpa.blocos[0]).toMatchObject({ nome: 'Mobilidade', exercicios: [{ nome: 'Tornozelo', repeticoes: '15' }] })
    expect(limpa.texto).toBe('')
  })

  it('reordena e copia com ids novos', () => {
    expect(mover(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    const original = [{ id: 'x', nome: 'Força', exercicios: [{ id: 'y', nome: 'Agachamento', series: 3, repeticoes: '10', cargaKg: 40 }] }]
    const copia = copiarBlocos(original)
    expect(copia[0].id).not.toBe('x')
    expect(copia[0].exercicios[0].id).not.toBe('y')
    expect(contarExercicios(copia)).toBe(1)
  })

  it('sabe quando há prescrição', () => {
    expect(temPrescricao({ prescricao: [] })).toBe(false)
    expect(temPrescricao({ prescricaoTexto: 'Mobilidade 2x15' })).toBe(true)
    expect(temPrescricao({ prescricao: antigo })).toBe(true)
  })
})
