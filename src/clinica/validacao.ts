import { t } from '../i18n'
import { corLegivelComTextoBranco } from '../lib/cor'
import type { DadosClinicaEditaveis } from './tipos'

export type ErrosClinica = Partial<Record<keyof DadosClinicaEditaveis, string>>

export function validarDadosClinica(d: DadosClinicaEditaveis): ErrosClinica {
  const a = t().acesso
  const erros: ErrosClinica = {}
  const nome = d.nome.trim()
  if (nome.length < 2) erros.nome = a.erroNomeCurto
  else if (nome.length > 120) erros.nome = a.erroNomeLongo
  if (!corLegivelComTextoBranco(d.corDestaque)) erros.corDestaque = a.erroCorClara
  if (!Number.isInteger(d.diaFechamento) || d.diaFechamento < 1 || d.diaFechamento > 31) {
    erros.diaFechamento = a.erroDia
  }
  return erros
}
