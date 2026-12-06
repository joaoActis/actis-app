export interface DadosPaciente {
  nome: string
  nascimento: string | null // AAAA-MM-DD
  sexo: string
  telefone: string
  email: string
  ocupacao: string
  domMMSS: string
  domMMII: string
  observacoes: string
}

export interface Paciente extends DadosPaciente {
  id: string
  ativo: boolean
  consentimento: { aceito: boolean; versao: string }
}

export const PACIENTE_VAZIO: DadosPaciente = {
  nome: '',
  nascimento: null,
  sexo: '',
  telefone: '',
  email: '',
  ocupacao: '',
  domMMSS: '',
  domMMII: '',
  observacoes: '',
}

/** Valores gravados no banco; o nome exibido vem do dicionário (pacientes.sexos / pacientes.dominancias). */
export const SEXOS = ['F', 'M', 'O']
export const DOMINANCIAS = ['Destro(a)', 'Canhoto(a)', 'Ambidestro(a)']

/** Versão do texto de consentimento (o texto em cada idioma fica em i18n/textos/pacientes.ts). */
export const VERSAO_CONSENTIMENTO = '1'
