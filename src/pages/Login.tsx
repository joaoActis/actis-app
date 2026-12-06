import { useState, type FormEvent } from 'react'
import { criarContaComEmail, entrarComEmail, entrarComGoogle, mensagemDeErro, recuperarSenha } from '../auth/autenticacao'
import { Alerta, Botao, Campo } from '../components/form'
import { SimboloProduto } from '../components/MarcaProduto'
import { NOME_PRODUTO } from '../config/produto'
import { EM_SIMULACAO } from '../lib/firebase'

type Modo = 'entrar' | 'criar' | 'recuperar'

function IconeGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export function Login() {
  const [modo, setModo] = useState<Modo>('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<'google' | 'email' | null>(null)

  function trocarModo(m: Modo) {
    setModo(m)
    setErro(null)
    setAviso(null)
  }

  async function google() {
    setErro(null)
    setOcupado('google')
    try {
      await entrarComGoogle()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(null)
    }
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    setErro(null)
    setAviso(null)
    if (modo === 'criar' && nome.trim().length < 2) return setErro('Informe seu nome.')
    if (modo === 'criar' && senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')
    setOcupado('email')
    try {
      if (modo === 'entrar') await entrarComEmail(email.trim(), senha)
      else if (modo === 'criar') await criarContaComEmail(nome.trim(), email.trim(), senha)
      else {
        await recuperarSenha(email.trim())
        setAviso('Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha.')
      }
    } catch (e) {
      // Na recuperação, não revelamos se o e-mail existe.
      if (modo === 'recuperar') setAviso('Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha.')
      else setErro(mensagemDeErro(e))
    } finally {
      setOcupado(null)
    }
  }

  const titulo = { entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Recuperar senha' }[modo]

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <SimboloProduto className="size-14" />
          <div>
            <div className="text-2xl font-bold tracking-tight">{NOME_PRODUTO}</div>
            <div className="text-sm text-slate-500">Gestão clínica para fisioterapeutas</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="mb-5 text-lg font-semibold">{titulo}</h1>

          {modo !== 'recuperar' && (
            <>
              <Botao variante="secundario" className="w-full" onClick={google} carregando={ocupado === 'google'} disabled={!!ocupado}>
                {ocupado !== 'google' && <IconeGoogle />}
                Continuar com Google
              </Botao>
              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px flex-1 bg-slate-200" />
                ou com e-mail
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={enviar} className="space-y-4" noValidate>
            {modo === 'criar' && <Campo rotulo="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" required />}
            <Campo rotulo="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            {modo !== 'recuperar' && (
              <Campo
                rotulo="Senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
                ajuda={modo === 'criar' ? 'Mínimo de 8 caracteres.' : undefined}
                required
              />
            )}
            {erro && <Alerta>{erro}</Alerta>}
            {aviso && <Alerta tipo="sucesso">{aviso}</Alerta>}
            <Botao type="submit" className="w-full" carregando={ocupado === 'email'} disabled={!!ocupado}>
              {modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar conta' : 'Enviar link'}
            </Botao>
          </form>

          <div className="mt-5 flex flex-col items-center gap-1 text-sm text-slate-600">
            {modo === 'entrar' && (
              <>
                <Botao variante="texto" onClick={() => trocarModo('recuperar')}>Esqueci minha senha</Botao>
                <span>
                  Não tem conta? <Botao variante="texto" onClick={() => trocarModo('criar')}>Criar conta</Botao>
                </span>
              </>
            )}
            {modo !== 'entrar' && <Botao variante="texto" onClick={() => trocarModo('entrar')}>Voltar para entrar</Botao>}
          </div>
        </div>

        {EM_SIMULACAO && (
          <p className="mt-4 text-center text-xs text-amber-700">Modo de teste: usando Firebase simulado no computador.</p>
        )}
      </div>
    </div>
  )
}
