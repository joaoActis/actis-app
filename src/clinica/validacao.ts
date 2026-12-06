import { corLegivelComTextoBranco } from '../lib/cor'
import type { DadosClinicaEditaveis } from './tipos'

export type ErrosClinica = Partial<Record<keyof DadosClinicaEditaveis, string>>

export function validarDadosClinica(d: DadosClinicaEditaveis): ErrosClinica {
  const erros: ErrosClinica = {}
  const nome = d.nome.trim()
  if (nome.length < 2) erros.nome = 'Informe o nome da clínica (mínimo 2 letras).'
  else if (nome.length > 120) erros.nome = 'Nome muito longo (máximo 120 caracteres).'
  if (!corLegivelComTextoBranco(d.corDestaque)) erros.corDestaque = 'Escolha uma cor mais escura.'
  if (!Number.isInteger(d.diaFechamento) || d.diaFechamento < 1 || d.diaFechamento > 31) {
    erros.diaFechamento = 'Escolha um dia entre 1 e 31.'
  }
  return erros
}
