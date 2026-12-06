import { useState, type FormEvent } from 'react'
import { mensagemDeErro, sair } from '../auth/autenticacao'
import { useUsuario } from '../auth/AuthProvider'
import { CamposClinica } from '../clinica/CamposClinica'
import { criarClinica } from '../clinica/servicoClinica'
import type { DadosClinicaEditaveis } from '../clinica/tipos'
import { validarDadosClinica, type ErrosClinica } from '../clinica/validacao'
import { Alerta, Botao } from '../components/form'
import { COR_PADRAO, NOME_PRODUTO } from '../config/produto'

export function CriarClinica() {
  const usuario = useUsuario()
  const [dados, setDados] = useState<DadosClinicaEditaveis>({ nome: '', corDestaque: COR_PADRAO, diaFechamento: 2 })
  const [erros, setErros] = useState<ErrosClinica>({})
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    const v = validarDadosClinica(dados)
    setErros(v)
    if (Object.keys(v).length) return
    setSalvando(true)
    setErro(null)
    try {
      await criarClinica(usuario, dados)
      // A tela troca sozinha quando a clínica aparece no banco.
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  const primeiroNome = usuario.displayName?.split(' ')[0]

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Bem-vindo{primeiroNome ? `, ${primeiroNome}` : ''}!</h1>
          <p className="mt-1 text-sm text-slate-500">Vamos configurar seu espaço no {NOME_PRODUTO}. Tudo isso pode ser alterado depois em Ajustes.</p>
        </div>
        <form onSubmit={enviar} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" noValidate>
          <CamposClinica dados={dados} erros={erros} onChange={setDados} />
          {erro && <div className="mt-5"><Alerta>{erro}</Alerta></div>}
          <Botao type="submit" className="mt-6 w-full" carregando={salvando}>Começar</Botao>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Entrou como {usuario.email}. <Botao variante="texto" onClick={() => sair()}>Usar outra conta</Botao>
        </p>
      </div>
    </div>
  )
}
