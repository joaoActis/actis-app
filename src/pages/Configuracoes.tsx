import { FileText, ImagePlus, Library, Lock, LogOut, Trash2 } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { mensagemDeErro, sair } from '../auth/autenticacao'
import { useUsuario } from '../auth/AuthProvider'
import { CamposClinica } from '../clinica/CamposClinica'
import { useClinica } from '../clinica/ClinicaProvider'
import { atualizarClinica, definirComissao, enviarLogo, removerLogo, TIPOS_LOGO, validarArquivoLogo } from '../clinica/servicoClinica'
import type { DadosClinicaEditaveis, Membro } from '../clinica/tipos'
import { validarDadosClinica, type ErrosClinica } from '../clinica/validacao'
import { Alerta, Botao, EntradaNumero } from '../components/form'
import { SeletorIdioma } from '../components/SeletorIdioma'
import { PLANOS, planoDa, visualPersonalizado } from '../config/produto'
import { useT } from '../i18n'
import { useColecao } from '../lib/useFirestore'
import { Cartao, TituloPagina } from '../components/ui'

function SecaoLogo() {
  const { clinica } = useClinica()
  const t = useT()
  const a = t.paginas.ajustes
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
      <h2 className="font-semibold">{a.logo}</h2>
      <p className="mt-1 text-sm text-slate-500">{a.logoDescricao}</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
          {clinica.logoUrl ? (
            <img src={clinica.logoUrl} alt={a.logoDe(clinica.nome)} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-slate-400">{a.semLogo}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={entrada} type="file" accept={TIPOS_LOGO.join(',')} onChange={escolher} className="hidden" />
          <Botao variante="secundario" onClick={() => entrada.current?.click()} carregando={enviando}>
            {!enviando && <ImagePlus className="size-4" aria-hidden />}
            {clinica.logoUrl ? a.trocarLogo : a.enviarLogo}
          </Botao>
          {clinica.logoUrl && !enviando && (
            <Botao variante="secundario" onClick={() => removerLogo(clinica.id).catch((e) => setErro(mensagemDeErro(e)))}>
              <Trash2 className="size-4" aria-hidden />
              {t.comum.acoes.remover}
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
  const t = useT()
  const a = t.paginas.ajustes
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
      setMensagem({ tipo: 'sucesso', texto: a.alteracoesSalvas })
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: mensagemDeErro(e) ?? t.comum.erroSalvar })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Cartao>
      <form onSubmit={salvar} noValidate>
        <h2 className="mb-4 font-semibold">{a.dadosClinica}</h2>
        <CamposClinica
          mostrarCor={visualPersonalizado(clinica)}
          dados={dados}
          erros={erros}
          onChange={(d) => {
            setDados(d)
            setMensagem(null)
          }}
        />
        {mensagem && <div className="mt-5"><Alerta tipo={mensagem.tipo}>{mensagem.texto}</Alerta></div>}
        <div className="mt-6 flex gap-2">
          <Botao type="submit" carregando={salvando} disabled={!alterado}>{a.salvarAlteracoes}</Botao>
          {alterado && (
            <Botao
              variante="secundario"
              onClick={() => setDados({ nome: clinica.nome, corDestaque: clinica.corDestaque, diaFechamento: clinica.diaFechamento })}
            >
              {a.desfazer}
            </Botao>
          )}
        </div>
      </form>
    </Cartao>
  )
}

function SecaoPlano() {
  const { clinica } = useClinica()
  const t = useT()
  const a = t.paginas.ajustes
  const plano = planoDa(clinica)
  return (
    <Cartao>
      <h2 className="font-semibold">{a.seuPlano}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {a.plano} <strong>{t.comum.planos[plano]}</strong>
      </p>
      {!PLANOS[plano].personalizarVisual && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <Lock className="size-4 text-slate-500" aria-hidden /> {a.visualClinica}
          </div>
          <p className="mt-1 text-sm text-slate-600">{a.visualClinicaDescricao}</p>
        </div>
      )}
    </Cartao>
  )
}

function SecaoComissoes() {
  const { clinica, membro } = useClinica()
  const t = useT()
  const a = t.paginas.ajustes
  const { dados: membros } = useColecao<Membro & { id: string }>(`clinicas/${clinica.id}/membros`, 'nome')
  const [valores, setValores] = useState<Record<string, number | null>>({})
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)
  if (membro.papel !== 'dono') return null

  async function salvar(uid: string) {
    const v = valores[uid]
    if (v == null || v < 0 || v > 100) return setMensagem({ tipo: 'erro', texto: a.comissaoInvalida })
    try {
      await definirComissao(clinica.id, uid, v)
      setValores((atual) => {
        const { [uid]: _, ...resto } = atual
        return resto
      })
      setMensagem({ tipo: 'sucesso', texto: a.comissaoSalva })
    } catch {
      setMensagem({ tipo: 'erro', texto: a.comissaoErro })
    }
  }

  return (
    <Cartao>
      <h2 className="font-semibold">{a.comissoes}</h2>
      <p className="mt-1 text-sm text-slate-500">{a.comissoesDescricao}</p>
      <ul className="mt-4 space-y-3">
        {membros.map((m) => {
          const valor = m.id in valores ? valores[m.id] : (m.comissaoPct ?? 0)
          return (
            <li key={m.id} className="flex flex-wrap items-end gap-3">
              <div className="min-w-0 flex-1 text-sm">
                <div className="truncate font-medium">{m.nome}</div>
                <div className="text-xs text-slate-500">{m.papel === 'dono' ? t.comum.papeis.dono : t.comum.fisio}</div>
              </div>
              <EntradaNumero rotulo={a.comissao} sufixo="%" valor={valor} min={0} max={100} className="w-28" onChange={(v) => setValores((atual) => ({ ...atual, [m.id]: v }))} />
              {m.id in valores && <Botao variante="secundario" onClick={() => salvar(m.id)}>{t.comum.acoes.salvar}</Botao>}
            </li>
          )
        })}
      </ul>
      {mensagem && <div className="mt-4"><Alerta tipo={mensagem.tipo}>{mensagem.texto}</Alerta></div>}
    </Cartao>
  )
}

export function Configuracoes() {
  const usuario = useUsuario()
  const { clinica } = useClinica()
  const t = useT()
  const a = t.paginas.ajustes
  return (
    <>
      <TituloPagina titulo={a.titulo} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <SecaoDados />
          {visualPersonalizado(clinica) && <SecaoLogo />}
          <SecaoComissoes />
        </div>
        <div className="space-y-6">
          <Cartao>
            <h2 className="font-semibold">{t.acesso.idioma}</h2>
            <p className="mt-1 text-sm text-slate-500">{a.idiomaDescricao}</p>
            <SeletorIdioma compacto className="mt-3" />
          </Cartao>
          <SecaoPlano />
          <Cartao>
            <h2 className="font-semibold">{a.suaConta}</h2>
            <div className="mt-3 text-sm">
              <div className="font-medium">{usuario.displayName ?? '—'}</div>
              <div className="text-slate-500">{usuario.email}</div>
            </div>
            <Botao variante="secundario" className="mt-4 w-full" onClick={() => sair()}>
              <LogOut className="size-4" aria-hidden />
              {t.comum.acoes.sair}
            </Botao>
          </Cartao>
          <Link to="/biblioteca" className="block lg:hidden">
            <Cartao className="flex items-center gap-3 hover:bg-slate-50">
              <Library className="size-5 text-slate-500" aria-hidden />
              <span className="text-sm font-medium">{t.comum.nav.biblioteca}</span>
            </Cartao>
          </Link>
          <Link to="/relatorios" className="block lg:hidden">
            <Cartao className="flex items-center gap-3 hover:bg-slate-50">
              <FileText className="size-5 text-slate-500" aria-hidden />
              <span className="text-sm font-medium">{t.comum.nav.relatorios}</span>
            </Cartao>
          </Link>
        </div>
      </div>
    </>
  )
}
