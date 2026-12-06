// Despesas fixas: cadastradas uma vez e lançadas automaticamente em todos os meses
// entre `inicioMes` e `fimMes` (inclusive; nulo = sem fim).
// Reajuste: encerra a despesa no mês anterior e cria outra a partir do novo mês,
// para que os meses passados não mudem.
import type { Despesa } from './tipos'

export interface DespesaFixa {
  id: string
  descricao: string
  categoria: string
  valorCentavos: number
  diaVencimento: number // 1–31 (meses mais curtos usam o último dia)
  inicioMes: string // AAAA-MM
  fimMes: string | null // AAAA-MM
}

export function fixaAtivaNoMes(f: Pick<DespesaFixa, 'inicioMes' | 'fimMes'>, mes: string): boolean {
  return f.inicioMes <= mes && (f.fimMes == null || mes <= f.fimMes)
}

function diaNoMes(mes: string, dia: number): string {
  const [a, m] = mes.split('-').map(Number)
  const ultimo = new Date(a, m, 0).getDate()
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

/** Lançamentos das despesas fixas num mês (como despesas comuns, com id "fixa:<id>"). */
export function despesasFixasDoMes(fixas: DespesaFixa[], mes: string): (Despesa & { fixaId: string; descricao: string })[] {
  return fixas
    .filter((f) => fixaAtivaNoMes(f, mes))
    .map((f) => ({
      id: `fixa:${f.id}`,
      fixaId: f.id,
      descricao: f.descricao,
      data: diaNoMes(mes, f.diaVencimento),
      categoria: f.categoria,
      valorCentavos: f.valorCentavos,
    }))
    .sort((a, b) => a.data.localeCompare(b.data))
}
