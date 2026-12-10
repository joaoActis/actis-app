import { describe, expect, it } from 'vitest'
import { despesasExemplo, pacoteExemplo, pagamentosExemplo, sessoesDoExemplo } from './exemplo'
import { contaComissoes, gerarRelatorioMensal, resultadoDe } from './relatorioMensal'
import type { PagamentoComissao } from './tipos'

// Exemplo do usuário: 6 sessões de R$ 170 por mês, comissão de 40% → R$ 408 gerados por mês.
const pagamentosComissao: PagamentoComissao[] = [{ id: 'pc-1', fisioId: 'fisio-ana', data: '2026-12-05', valorCentavos: 40_800 }]
const dados = { pacotes: [pacoteExemplo], pagamentos: pagamentosExemplo, sessoes: sessoesDoExemplo(), despesas: despesasExemplo, pagamentosComissao }

describe('resultado da clínica e conta das comissões', () => {
  it('resultado = realizado − comissões geradas − despesas', () => {
    const nov = gerarRelatorioMensal('2026-11', dados)
    expect(nov.comissoesCentavos).toBe(40_800)
    expect(nov.resultadoCentavos).toBe(102_000 - 40_800 - 150_000)
  })

  it('comissão não entra nas despesas; a paga sai do caixa no mês do pagamento', () => {
    const nov = gerarRelatorioMensal('2026-11', dados)
    const dez = gerarRelatorioMensal('2026-12', dados)
    expect(nov.despesasCentavos).toBe(150_000)
    expect(dez.despesasCentavos).toBe(150_000)
    // novembro: nada pago ainda
    expect(nov.comissoesPagasCentavos).toBe(0)
    expect(nov.saldoCaixaCentavos).toBe(102_000 - 150_000)
    // dezembro: pagou a comissão de novembro
    expect(dez.comissoesPagasCentavos).toBe(40_800)
    expect(dez.saldoCaixaCentavos).toBe(102_000 - 150_000 - 40_800)
    expect(dez.porFisio[0]).toMatchObject({ fisioId: 'fisio-ana', comissaoCentavos: 40_800, comissaoPagaCentavos: 40_800 })
    // o faturamento continua bruto
    expect(dez.realizadoCentavos).toBe(102_000)
  })

  it('a pagar = tudo o que foi gerado até a data − tudo o que foi pago', () => {
    expect(contaComissoes(dados.sessoes, pagamentosComissao, '2026-11-30')).toEqual([
      { fisioId: 'fisio-ana', geradaCentavos: 40_800, pagaCentavos: 0, aPagarCentavos: 40_800 },
    ])
    expect(contaComissoes(dados.sessoes, pagamentosComissao, '2026-12-31')).toEqual([
      { fisioId: 'fisio-ana', geradaCentavos: 81_600, pagaCentavos: 40_800, aPagarCentavos: 40_800 },
    ])
  })

  it('falta não cobrada não gera comissão', () => {
    const sessoes = sessoesDoExemplo({ 0: 'falta_nao_cobrada', 1: 'falta_cobrada' })
    const [ana] = contaComissoes(sessoes, [], '2026-11-30')
    expect(ana.geradaCentavos).toBe(5 * 6_800)
  })

  it('fechamento antigo sem o campo: resultado é calculado', () => {
    expect(resultadoDe({ realizadoCentavos: 100_000, comissoesCentavos: 40_000, despesasCentavos: 30_000 })).toBe(30_000)
  })
})
