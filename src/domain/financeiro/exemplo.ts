// Dados de EXEMPLO (fictícios) baseados no caso descrito pelo usuário:
// pacote de R$ 2.040,00 para 12 sessões (R$ 170/sessão), 3x por semana,
// 6 sessões em novembro e 6 em dezembro. Usado nos testes.
import { dividirEmParcelas } from './dinheiro'
import type { Despesa, Pacote, Pagamento, Sessao, StatusSessao } from './tipos'

export const pacoteExemplo: Pacote = {
  id: 'pac-1',
  pacienteId: 'paciente-a',
  valorTotalCentavos: 204_000,
  qtdSessoes: 12,
  dataVenda: '2026-11-18',
}

export const pagamentosExemplo: Pagamento[] = [
  { id: 'pg-1', pacienteId: 'paciente-a', pacoteId: 'pac-1', data: '2026-11-18', valorCentavos: 102_000 },
  { id: 'pg-2', pacienteId: 'paciente-a', pacoteId: 'pac-1', data: '2026-12-18', valorCentavos: 102_000 },
]

// Seg/Qua/Sex a partir de 18/11/2026 (quarta-feira).
const datas = [
  '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27', '2026-11-30',
  '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14',
]

export function sessoesDoExemplo(statusPorIndice: Partial<Record<number, StatusSessao>> = {}): Sessao[] {
  const valores = dividirEmParcelas(pacoteExemplo.valorTotalCentavos, pacoteExemplo.qtdSessoes)
  return datas.map((data, i) => ({
    id: `s-${i + 1}`,
    pacienteId: pacoteExemplo.pacienteId,
    fisioId: 'fisio-ana',
    pacoteId: pacoteExemplo.id,
    inicio: `${data}T08:00`,
    status: statusPorIndice[i] ?? 'realizada',
    valorSessaoCentavos: valores[i],
    comissaoPct: 40,
  }))
}

export const despesasExemplo: Despesa[] = [
  { id: 'd-1', data: '2026-11-05', categoria: 'Aluguel', valorCentavos: 150_000 },
  { id: 'd-2', data: '2026-12-05', categoria: 'Aluguel', valorCentavos: 150_000 },
]
