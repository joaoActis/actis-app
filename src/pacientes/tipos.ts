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

export const OPCOES_SEXO = [
  { valor: '', rotulo: '—' },
  { valor: 'F', rotulo: 'Feminino' },
  { valor: 'M', rotulo: 'Masculino' },
  { valor: 'O', rotulo: 'Outro' },
]
export const OPCOES_DOMINANCIA = ['', 'Destro(a)', 'Canhoto(a)', 'Ambidestro(a)']

/** Texto exibido ao registrar o consentimento (versão 1). */
export const TEXTO_CONSENTIMENTO =
  'O paciente (ou responsável) autorizou o registro e o tratamento dos seus dados pessoais e de saúde para fins de avaliação e acompanhamento fisioterapêutico, conforme a LGPD.'
export const VERSAO_CONSENTIMENTO = '1'
