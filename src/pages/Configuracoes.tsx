import { FileText, ImagePlus, LogOut, Trash2 } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { mensagemDeErro, sair } from '../auth/autenticacao'
import { useUsuario } from '../auth/AuthProvider'
import { CamposClinica } from '../clinica/CamposClinica'
import { useClinica } from '../clinica/ClinicaProvider'
import { atualizarClinica, enviarLogo, removerLogo, TIPOS_LOGO, validarArquivoLogo } from '../clinica/servicoClinica'
import type { DadosClinicaEditaveis } from '../clinica/tipos'
import { validarDadosClinica, type ErrosClinica } from '../clinica/validacao'
import { Alerta, Botao } from '../components/form'
import { Cartao, TituloPagina } from '../components/ui'

function SecaoLogo() {
  const { clinica } = useClinica()
  const entrada = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function escolher(ev: ChangeEvent<HTMLInputElement>) {
    const arquivo = ev.target.files?.[0]
    ev.target.value = ''
    if (!arquivo) return
    const invalido = validarArquivoLogo(arquivo)
    if (invalido) return setErro(invalido)
    setErro(null)
    setEnviando(true)
    try {
      await enviarLogo(clinica.id, arquivo)
    } catch (e) {
      setErro(e instanceof Error && !('code' in e) ? e.message : mensagemDeErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Cartao>
      <h2 className="font-semibold">Logo</h2>
      <p className="mt-1 text-sm text-slate-500">Aparece no topo do sistema e nos relatórios em PDF. PNG, JPG ou WEBP, até 2 MB.</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
          {clinica.logoUrl ? (
            <img src={clinica.logoUrl} alt={`Logo de ${clinica.nome}`} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-slate-400">Sem logo</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={entrada} type="file" accept={TIPOS_LOGO.join(',')} onChange={escolher} className="hidden" />
          <Botao variante="secundario" onClick={() => entrada.current?.click()} carregando={enviando}>
            {!enviando && <ImagePlus className="size-4" aria-hidden />}
            {clinica.logoUrl ? 'Trocar logo' : 'Enviar logo'}
          </Botao>
          {clinica.logoUrl && !enviando && (
            <Botao variante="secundario" onClick={() => removerLogo(clinica.id).catch((e) => setErro(mensagemDeErro(e)))}>
              <Trash2 className="size-4" aria-hidden />
              Remover
            </Botao>
          )}
        </div>
      </div>
      {erro && <div className="mt-4"><Alerta>{erro}</Alerta></div>}
    </Cartao>
  )
}

function SecaoDados() {
  const { clinica } = useClinica()
  const [dados, setDados] = useState<DadosClinicaEditaveis>({
    nome: clinica.nome,
    corDestaque: clinica.corDestaque,
    diaFechamento: clinica.diaFechamento,
  })
  const [erros, setErros] = useState<ErrosClinica>({})
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)
  const [salvando, setSalvando] = useState(false)

  const alterado =
    dados.nome !== clinica.nome || dados.corDestaque !== clinica.corDestaque || dados.diaFechamento !== clinica.diaFechamento

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const v = validarDadosClinica(dados)
    setErros(v)
    if (Object.keys(v).length) return
    setSalvando(true)
    setMensagem(null)
    try {
      await atualizarClinica(clinica.id, dados)
      setMensagem({ tipo: 'sucesso', texto: 'Alterações salvas.' })
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) ?? 'Não foi possível salvar.' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Cartao>
      <form onSubmit={salvar} noValidate>
        <h2 className="mb-4 font-semibold">Dados da clínica</h2>
        <CamposClinica
          dados={dados}
          erros={erros}
          onChange={(d) => {
            setDados(d)
            setMensagem(null)
          }}
        />
        {mensagem && <div className="mt-5"><Alerta tipo={mensagem.tipo}>{mensagem.texto}</Alerta></div>}
        <div className="mt-6 flex gap-2">
          <Botao type="submit" carregando={salvando} disabled={!alterado}>Salvar alterações</Botao>
          {alterado && (
            <Botao
              variante="secundario"
              onClick={() => setDados({ nome: clinica.nome, corDestaque: clinica.corDestaque, diaFechamento: clinica.diaFechamento })}
            >
              Desfazer
            </Botao>
          )}
        </div>
      </form>
    </Cartao>
  )
}

export function Configuracoes() {
  const usuario = useUsuario()
  return (
    <>
      <TituloPagina titulo="Ajustes" />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <SecaoDados />
          <SecaoLogo />
        </div>
        <div className="space-y-6">
          <Cartao>
            <h2 className="font-semibold">Sua conta</h2>
            <div className="mt-3 text-sm">
              <div className="font-medium">{usuario.displayName ?? '—'}</div>
              <div className="text-slate-500">{usuario.email}</div>
            </div>
            <Botao variante="secundario" className="mt-4 w-full" onClick={() => sair()}>
              <LogOut className="size-4" aria-hidden />
              Sair
            </Botao>
          </Cartao>
          <Link to="/relatorios" className="block lg:hidden">
            <Cartao className="flex items-center gap-3 hover:bg-slate-50">
              <FileText className="size-5 text-slate-500" aria-hidden />
              <span className="text-sm font-medium">Relatórios</span>
            </Cartao>
          </Link>
        </div>
      </div>
    </>
  )
}
