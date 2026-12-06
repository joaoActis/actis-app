// Fechamento mensal: o mês vai sempre do dia 1 ao último dia.
// No "dia de fechamento" do mês seguinte, o mês anterior é consolidado e travado.
// Se o dia escolhido não existir no mês (ex.: 31 em fevereiro), usa o último dia.

export function mesAnterior(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  return m === 1 ? `${ano - 1}-12` : `${ano}-${String(m - 1).padStart(2, '0')}`
}

export function proximoMes(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  return m === 12 ? `${ano + 1}-01` : `${ano}-${String(m + 1).padStart(2, '0')}`
}

function validarDia(diaFechamento: number) {
  if (!Number.isInteger(diaFechamento) || diaFechamento < 1 || diaFechamento > 31) {
    throw new Error('Dia de fechamento deve ser entre 1 e 31')
  }
}

/** Data ('AAAA-MM-DD') em que o mês informado é fechado e travado. */
export function dataDeFechamento(mes: string, diaFechamento: number): string {
  validarDia(diaFechamento)
  const seguinte = proximoMes(mes)
  const [ano, m] = seguinte.split('-').map(Number)
  const ultimoDia = new Date(ano, m, 0).getDate()
  const dia = Math.min(diaFechamento, ultimoDia)
  return `${seguinte}-${String(dia).padStart(2, '0')}`
}

/** Se hoje é dia de fechamento, retorna o mês a consolidar; senão, null. */
export function mesParaFecharHoje(hoje: string, diaFechamento: number): string | null {
  const anterior = mesAnterior(hoje.slice(0, 7))
  return dataDeFechamento(anterior, diaFechamento) === hoje ? anterior : null
}

/** Um mês fica travado para edições financeiras a partir da sua data de fechamento. */
export function mesEstaTravado(mes: string, hoje: string, diaFechamento: number): boolean {
  return hoje >= dataDeFechamento(mes, diaFechamento)
}
