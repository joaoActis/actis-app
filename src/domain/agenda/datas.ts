// Datas como texto local: 'AAAA-MM-DD' e 'AAAA-MM-DDTHH:mm'.
// Os cálculos usam UTC internamente só para evitar efeitos de fuso/horário de verão.

function paraUTC(data: string): Date {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}

function deUTC(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

export function adicionarDias(data: string, dias: number): string {
  const d = paraUTC(data)
  d.setUTCDate(d.getUTCDate() + dias)
  return deUTC(d)
}

/** 0 = domingo … 6 = sábado */
export function diaDaSemana(data: string): number {
  return paraUTC(data).getUTCDay()
}

/** Segunda-feira da semana da data. */
export function inicioDaSemana(data: string): string {
  const dia = diaDaSemana(data)
  return adicionarDias(data, dia === 0 ? -6 : 1 - dia)
}

export function diasDaSemana(data: string): string[] {
  const seg = inicioDaSemana(data)
  return Array.from({ length: 7 }, (_, i) => adicionarDias(seg, i))
}

/** Grade do mês (semanas de segunda a domingo), incluindo dias dos meses vizinhos. */
export function gradeDoMes(mes: string): string[][] {
  const primeiro = `${mes}-01`
  let inicio = inicioDaSemana(primeiro)
  const semanas: string[][] = []
  do {
    semanas.push(Array.from({ length: 7 }, (_, i) => adicionarDias(inicio, i)))
    inicio = adicionarDias(inicio, 7)
  } while (inicio.slice(0, 7) === mes)
  return semanas
}

export function adicionarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const total = a * 12 + (m - 1) + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const DIAS_LONGOS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const nomeDiaCurto = (data: string) => DIAS_CURTOS[diaDaSemana(data)]
export const nomeDiaLongo = (data: string) => DIAS_LONGOS[diaDaSemana(data)]
export const nomeMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]
export const DIAS_SEMANA_CURTOS = DIAS_CURTOS

/** Minutos desde 00:00 de 'AAAA-MM-DDTHH:mm'. */
export function minutosDoDia(dataHora: string): number {
  const [h, m] = dataHora.slice(11, 16).split(':').map(Number)
  return h * 60 + m
}

export function hora(dataHora: string): string {
  return dataHora.slice(11, 16)
}

export function somarMinutos(dataHora: string, minutos: number): string {
  const total = minutosDoDia(dataHora) + minutos
  const dias = Math.floor(total / 1440)
  const resto = ((total % 1440) + 1440) % 1440
  const data = adicionarDias(dataHora.slice(0, 10), dias)
  return `${data}T${String(Math.floor(resto / 60)).padStart(2, '0')}:${String(resto % 60).padStart(2, '0')}`
}
