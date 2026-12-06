import { describe, expect, it } from 'vitest'
import { aplicarPercentual, dividirEmParcelas, formatarReais } from './dinheiro'
import { despesasExemplo, pacoteExemplo, pagamentosExemplo, sessoesDoExemplo } from './exemplo'
import { despesasFixasDoMes, type DespesaFixa } from './despesasFixas'
import { dataDeFechamento, mesEstaTravado, mesParaFecharHoje } from './fechamento'
import { gerarRelatorioMensal } from './relatorioMensal'
import { saldoDoPacote, saldoDoPaciente, valoresParaNovasSessoes } from './sessoes'
import type { Sessao } from './tipos'

const dados = (sessoes: Sessao[]) => ({ pacotes: [pacoteExemplo], pagamentos: pagamentosExemplo, sessoes, despesas: despesasExemplo })

describe('valores do pacote', () => {
  it('R$ 2.040,00 em 12 sessões = R$ 170,00 cada', () => {
    expect(dividirEmParcelas(204_000, 12)).toEqual(Array(12).fill(17_000))
  })

  it('resto da divisão vai para a última sessão e a soma bate', () => {
    const p = dividirEmParcelas(100_000, 3)
    expect(p).toEqual([33_333, 33_333, 33_334])
    expect(p.reduce((a, b) => a + b)).toBe(100_000)
  })

  it('formata em reais', () => {
    expect(formatarReais(102_000)).toMatch(/R\$\s?1\.020,00/)
  })
})

describe('faturamento por competência (exemplo do usuário)', () => {
  it('6 sessões em novembro e 6 em dezembro → R$ 1.020,00 em cada mês', () => {
    const sessoes = sessoesDoExemplo()
    expect(gerarRelatorioMensal('2026-11', dados(sessoes)).realizadoCentavos).toBe(102_000)
    expect(gerarRelatorioMensal('2026-12', dados(sessoes)).realizadoCentavos).toBe(102_000)
  })

  it('o pacote vendido entra como "vendido" apenas no mês da venda', () => {
    const sessoes = sessoesDoExemplo()
    expect(gerarRelatorioMensal('2026-11', dados(sessoes)).vendidoCentavos).toBe(204_000)
    expect(gerarRelatorioMensal('2026-12', dados(sessoes)).vendidoCentavos).toBe(0)
  })

  it('comissão de 40% sobre o faturamento realizado do fisio', () => {
    const nov = gerarRelatorioMensal('2026-11', dados(sessoesDoExemplo()))
    expect(nov.porFisio).toHaveLength(1)
    expect(nov.porFisio[0].comissaoCentavos).toBe(40_800) // 40% de 1.020
    expect(aplicarPercentual(17_000, 40)).toBe(6_800)
  })
})

describe('faltas e remarcações', () => {
  it('falta cobrada desconta do pacote e conta no faturamento e na comissão', () => {
    const sessoes = sessoesDoExemplo({ 2: 'falta_cobrada' })
    const nov = gerarRelatorioMensal('2026-11', dados(sessoes))
    expect(nov.realizadoCentavos).toBe(102_000)
    expect(nov.porFisio[0].faltasCobradas).toBe(1)
    expect(nov.porFisio[0].sessoesRealizadas).toBe(5)
    expect(nov.porFisio[0].comissaoCentavos).toBe(40_800)
    expect(saldoDoPacote(pacoteExemplo, sessoes).consumidas).toBe(12)
  })

  it('falta não cobrada e remarcada não consomem o pacote nem faturam', () => {
    const sessoes = sessoesDoExemplo({ 0: 'falta_nao_cobrada', 1: 'remarcada' })
    const nov = gerarRelatorioMensal('2026-11', dados(sessoes))
    expect(nov.realizadoCentavos).toBe(68_000) // 4 × 170
    const saldo = saldoDoPacote(pacoteExemplo, sessoes)
    expect(saldo.consumidas).toBe(10)
    expect(saldo.restantes).toBe(2)
    expect(saldo.acabando).toBe(true)
  })

  it('sessões apenas agendadas ainda não faturam', () => {
    const sessoes = sessoesDoExemplo(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, 'agendada'])))
    expect(gerarRelatorioMensal('2026-12', dados(sessoes)).realizadoCentavos).toBe(0)
    expect(saldoDoPacote(pacoteExemplo, sessoes)).toMatchObject({ consumidas: 0, agendadas: 12, semAgendar: 0 })
  })
})

describe('caixa', () => {
  it('recebido, despesas, saldo e a receber', () => {
    const nov = gerarRelatorioMensal('2026-11', dados(sessoesDoExemplo()))
    expect(nov.recebidoCentavos).toBe(102_000)
    expect(nov.despesasCentavos).toBe(150_000)
    expect(nov.saldoCaixaCentavos).toBe(-48_000)
    expect(nov.aReceberCentavos).toBe(102_000)
    expect(gerarRelatorioMensal('2026-12', dados(sessoesDoExemplo())).aReceberCentavos).toBe(0)
  })
})

describe('vagas do pacote', () => {
  it('12 sessões novas de um pacote de R$ 2.040 valem R$ 170 cada', () => {
    expect(valoresParaNovasSessoes(pacoteExemplo, [], 12)).toEqual(Array(12).fill(17_000))
  })

  it('a sessão que completa o pacote leva o resto, e a soma fecha exatamente', () => {
    const pacote = { valorTotalCentavos: 100_000, qtdSessoes: 3 }
    expect(valoresParaNovasSessoes(pacote, [], 3)).toEqual([33_333, 33_333, 33_334])
    // Uma das três ficou como falta não cobrada (liberou a vaga); a reposição completa o pacote.
    expect(valoresParaNovasSessoes(pacote, [33_333, 33_334], 1)).toEqual([33_333])
  })

  it('não deixa agendar além das sessões do pacote', () => {
    expect(() => valoresParaNovasSessoes(pacoteExemplo, Array(10).fill(17_000), 3)).toThrow(/só tem 2/)
    expect(() => valoresParaNovasSessoes(pacoteExemplo, Array(12).fill(17_000), 1)).toThrow(/não tem mais/)
  })
})

describe('saldo do paciente', () => {
  it('pacote menos pagamentos, somando avulsas realizadas', () => {
    const avulsa: Sessao = { id: 'av', pacienteId: 'paciente-a', fisioId: 'f', pacoteId: null, inicio: '2026-12-20T10:00', status: 'realizada', valorSessaoCentavos: 20_000, comissaoPct: 0 }
    const s = saldoDoPaciente([pacoteExemplo], pagamentosExemplo.slice(0, 1), [...sessoesDoExemplo(), avulsa])
    expect(s).toEqual({ devidoCentavos: 224_000, pagoCentavos: 102_000, saldoCentavos: 122_000 })
  })
})

describe('despesas fixas e variáveis', () => {
  const aluguel: DespesaFixa = { id: 'f1', descricao: 'Aluguel', categoria: 'Aluguel', valorCentavos: 150_000, diaVencimento: 31, inicioMes: '2026-11', fimMes: '2027-01' }
  const reajuste: DespesaFixa = { ...aluguel, id: 'f2', valorCentavos: 165_000, inicioMes: '2027-02', fimMes: null }

  it('lança a fixa em todos os meses do período, com vencimento ajustado ao mês', () => {
    expect(despesasFixasDoMes([aluguel], '2026-10')).toEqual([])
    expect(despesasFixasDoMes([aluguel], '2026-11')[0]).toMatchObject({ data: '2026-11-30', valorCentavos: 150_000, fixaId: 'f1' })
    expect(despesasFixasDoMes([aluguel, reajuste], '2027-02')).toHaveLength(1)
    expect(despesasFixasDoMes([aluguel, reajuste], '2027-02')[0]).toMatchObject({ data: '2027-02-28', valorCentavos: 165_000 })
  })

  it('o relatório soma fixas e variáveis e separa os dois totais', () => {
    const nov = gerarRelatorioMensal('2026-11', { ...dados(sessoesDoExemplo()), despesasFixas: [aluguel] })
    expect(nov.despesasFixasCentavos).toBe(150_000)
    expect(nov.despesasVariaveisCentavos).toBe(150_000) // despesasExemplo
    expect(nov.despesasCentavos).toBe(300_000)
    expect(nov.saldoCaixaCentavos).toBe(102_000 - 300_000)
  })
})

describe('fechamento mensal', () => {
  it('com fechamento no dia 2, novembro é fechado em 02/12', () => {
    expect(dataDeFechamento('2026-11', 2)).toBe('2026-12-02')
    expect(mesParaFecharHoje('2026-12-02', 2)).toBe('2026-11')
    expect(mesParaFecharHoje('2026-12-03', 2)).toBeNull()
  })

  it('o mês fica travado a partir da data de fechamento', () => {
    expect(mesEstaTravado('2026-11', '2026-12-01', 2)).toBe(false)
    expect(mesEstaTravado('2026-11', '2026-12-02', 2)).toBe(true)
  })

  it('dia inexistente usa o último dia do mês; virada de ano funciona', () => {
    expect(dataDeFechamento('2027-01', 31)).toBe('2027-02-28')
    expect(dataDeFechamento('2026-12', 2)).toBe('2027-01-02')
    expect(mesParaFecharHoje('2027-01-02', 2)).toBe('2026-12')
  })
})
