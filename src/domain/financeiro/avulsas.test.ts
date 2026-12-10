import { describe, expect, it } from 'vitest'
import { aReceberAvulsas } from './relatorioMensal'
import type { Pagamento, Sessao } from './tipos'

const sessao = (id: string, inicio: string, status: Sessao['status'], valor: number, pacoteId: string | null = null): Sessao =>
  ({ id, pacienteId: 'p1', fisioId: 'f1', pacoteId, inicio, status, valorSessaoCentavos: valor, comissaoPct: 0 }) as Sessao
const pag = (data: string, valor: number, pacoteId: string | null = null): Pagamento =>
  ({ id: data, pacienteId: 'p1', pacoteId, data, valorCentavos: valor }) as Pagamento

describe('a receber das sessões avulsas', () => {
  it('avulsa realizada e não paga entra no a receber', () => {
    expect(aReceberAvulsas([sessao('a', '2026-12-10T10:00', 'realizada', 20000)], [], '2026-12-31')).toBe(20000)
  })
  it('agendada, de pacote ou depois da data não entra', () => {
    const s = [sessao('a', '2026-12-10T10:00', 'agendada', 20000), sessao('b', '2026-12-10T10:00', 'realizada', 17000, 'pac'), sessao('c', '2027-01-05T10:00', 'realizada', 20000)]
    expect(aReceberAvulsas(s, [], '2026-12-31')).toBe(0)
  })
  it('pagamento sem pacote abate; pagamento de pacote não', () => {
    const s = [sessao('a', '2026-12-10T10:00', 'realizada', 20000), sessao('b', '2026-12-11T10:00', 'falta_cobrada', 20000)]
    expect(aReceberAvulsas(s, [pag('2026-12-12', 20000), pag('2026-12-12', 50000, 'pac')], '2026-12-31')).toBe(20000)
  })
})
