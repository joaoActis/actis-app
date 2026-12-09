import { ClinicaProvider, useEstadoClinica } from '../clinica/ClinicaProvider'
import { Alerta, Botao, Carregando } from '../components/form'
import { useT } from '../i18n'
import { AppLayout } from '../layouts/AppLayout'
import { CriarClinica } from '../pages/CriarClinica'
import { Login } from '../pages/Login'
import { sair } from './autenticacao'
import { useAuth } from './AuthProvider'

function ConteudoComClinica() {
  const estado = useEstadoClinica()
  const t = useT()
  if (estado.status === 'carregando') return <Carregando texto={t.comum.abrindoClinica} />
  if (estado.status === 'sem-clinica') return <CriarClinica />
  if (estado.status === 'sem-acesso') {
    return (
      <div className="mx-auto max-w-sm px-4 py-16 text-center">
        <Alerta tipo="info">{t.comum.semAcessoClinica}</Alerta>
        <Botao variante="secundario" className="mt-4" onClick={() => sair()}>{t.comum.acoes.sair}</Botao>
      </div>
    )
  }
  if (estado.status === 'erro') {
    return (
      <div className="mx-auto max-w-sm px-4 py-16 text-center">
        <Alerta>{t.comum.erroCarregarClinica}</Alerta>
        <Botao variante="secundario" className="mt-4" onClick={() => sair()}>{t.comum.acoes.sair}</Botao>
      </div>
    )
  }
  return <AppLayout />
}

/** Decide o que mostrar: login, criação da clínica ou o sistema. */
export function Portao() {
  const { carregando, usuario } = useAuth()
  if (carregando) return <Carregando />
  if (!usuario) return <Login />
  return (
    <ClinicaProvider key={usuario.uid} uid={usuario.uid}>
      <ConteudoComClinica />
    </ClinicaProvider>
  )
}
