import clsx from 'clsx'
import { Info, Pencil, Plus, RotateCcw, UserMinus } from 'lucide-react'
import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { useClinica } from '../../clinica/ClinicaProvider'
import { adicionarMembro, definirAcesso, editarMembro, EmailEmUso } from '../../clinica/servicoEquipe'
import { FUNCOES_EQUIPE, type Membro, type Papel } from '../../clinica/tipos'
import { Alerta, Botao, Modal } from '../../components/form'
import { Cartao, TituloPagina } from '../../components/ui'
import { useT } from '../../i18n'
import { useColecao } from '../../lib/useFirestore'

type MembroComId = Membro & { id: string }

export function Equipe() {
  const { clinica, membro } = useClinica()
  const t = useT()
  const e = t.equipe
  const ehDono = membro.papel === 'dono'
  const { dados: membros, carregando } = useColecao<MembroComId>(ehDono ? `clinicas/${clinica.id}/membros` : null, 'nome')
  const [editando, setEditando] = useState<MembroComId | 'novo' | null>(null)
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)

  if (!ehDono) {
    return (
      <>
        <TituloPagina titulo={e.titulo} />
        <Alerta tipo="info">{e.soDono}</Alerta>
      </>
    )
  }

  // Ativos primeiro (o dono no topo), depois quem perdeu o acesso.
  const ordem = (m: MembroComId) => (m.papel === 'dono' ? 0 : m.ativo ? 1 : 2)
  const lista = [...membros].sort((a, b) => ordem(a) - ordem(b) || a.nome.localeCompare(b.nome))

  async function alternarAcesso(m: MembroComId) {
    if (m.ativo && !window.confirm(e.confirmarRemover(m.nome))) return
    try {
      await definirAcesso(clinica.id, m.id, !m.ativo)
      setMensagem({ tipo: 'sucesso', texto: m.ativo ? e.removido(m.nome) : e.reativado(m.nome) })
    } catch {
      setMensagem({ tipo: 'erro', texto: e.erroSalvar })
    }
  }

  return (
    <>
      <TituloPagina
        titulo={e.titulo}
        descricao={e.descricao}
        acoes={
          <Botao onClick={() => setEditando('novo')}>
            <Plus className="size-4" aria-hidden /> {e.adicionar}
          </Botao>
        }
      />
      {mensagem && <div className="mb-4"><Alerta tipo={mensagem.tipo}>{mensagem.texto}</Alerta></div>}

      <Cartao className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">{e.colNome}</th>
                <th className="px-4 py-3 font-medium">{e.colFuncao}</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">{e.colRegistro}</th>
                <th className="px-4 py-3 text-right font-medium">{e.colComissao}</th>
                <th className="px-4 py-3 text-right font-medium"><span className="sr-only">{e.colAcoes}</span></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((m) => (
                <tr key={m.id} className={clsx('border-t border-slate-100 first:border-t-0', !m.ativo && 'text-slate-400')}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      <span className={clsx(!m.ativo && 'text-slate-400')}>{m.nome}</span>
                      {m.id === membro.uid && <span className="ml-1.5 text-xs font-normal text-slate-500">({e.voce})</span>}
                    </div>
                    <div className="text-xs text-slate-500">{m.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    {t.comum.papeis[m.papel]}
                    {!m.ativo && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{e.inativo}</span>}
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">{m.registro || '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{m.comissaoPct ?? 0}%</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {m.ativo && (
                        <button type="button" onClick={() => setEditando(m)} aria-label={e.editar(m.nome)} title={e.editar(m.nome)} className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                          <Pencil className="size-4" />
                        </button>
                      )}
                      {m.papel !== 'dono' &&
                        (m.ativo ? (
                          <button type="button" onClick={() => alternarAcesso(m)} aria-label={e.remover(m.nome)} title={e.remover(m.nome)} className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700">
                            <UserMinus className="size-4" />
                          </button>
                        ) : (
                          <Botao variante="texto" onClick={() => alternarAcesso(m)}>
                            <RotateCcw className="size-4" aria-hidden /> {e.reativar}
                          </Botao>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!carregando && lista.length <= 1 && <p className="border-t border-slate-100 px-4 py-6 text-center text-sm text-slate-500">{e.vazio}</p>}
      </Cartao>

      <Modal aberto={editando !== null} onFechar={() => setEditando(null)} titulo={editando === 'novo' ? e.novoMembro : e.editarMembro} largura="max-w-lg">
        {editando !== null && (
          <FormMembro
            key={editando === 'novo' ? 'novo' : editando.id}
            membro={editando === 'novo' ? null : editando}
            onCancelar={() => setEditando(null)}
            onSalvo={(texto) => {
              setEditando(null)
              setMensagem({ tipo: 'sucesso', texto })
            }}
          />
        )}
      </Modal>
    </>
  )
}

/** Campo com rótulo em caixa alta, no estilo da janela da equipe. */
function CampoEquipe({ rotulo, obrigatorio, ajuda, children }: { rotulo: string; obrigatorio?: boolean; ajuda?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
        {rotulo}
        {obrigatorio && <span className="text-brand-texto"> *</span>}
      </label>
      {children(id)}
      {ajuda && <p className="mt-1 text-xs text-slate-500">{ajuda}</p>}
    </div>
  )
}

const estiloEntrada =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm'

function Entrada(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(estiloEntrada, props.className)} />
}

function FormMembro({ membro, onCancelar, onSalvo }: { membro: MembroComId | null; onCancelar: () => void; onSalvo: (mensagem: string) => void }) {
  const { clinica } = useClinica()
  const t = useT()
  const e = t.equipe
  const novo = membro === null
  const ehDono = membro?.papel === 'dono'
  const [nome, setNome] = useState(membro?.nome ?? '')
  const [papel, setPapel] = useState<Papel>(membro?.papel ?? 'fisio')
  const [registro, setRegistro] = useState(membro?.registro ?? '')
  const [comissao, setComissao] = useState(String(membro?.comissaoPct ?? 0))
  const [email, setEmail] = useState(membro?.email ?? '')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const profissionalSaude = papel === 'fisio' || papel === 'dono'

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    const pct = Number(comissao.replace(',', '.'))
    if (!nome.trim() || (novo && (!email.trim() || !senha))) return setErro(e.obrigatorio)
    if (nome.trim().length < 2) return setErro(e.nomeCurto)
    if (novo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErro(e.emailInvalido)
    if (novo && senha.length < 6) return setErro(e.senhaCurta)
    if (comissao.trim() === '' || Number.isNaN(pct) || pct < 0 || pct > 100) return setErro(e.comissaoInvalida)
    setErro(null)
    setSalvando(true)
    const dados = { nome, registro: profissionalSaude ? registro : '', comissaoPct: pct }
    try {
      if (novo) {
        await adicionarMembro(clinica.id, { ...dados, papel: papel as Exclude<Papel, 'dono'> }, email, senha)
        onSalvo(e.adicionado(nome.trim()))
      } else {
        await editarMembro(clinica.id, membro.id, { ...dados, papel })
        onSalvo(e.salvo)
      }
    } catch (err) {
      setErro(err instanceof EmailEmUso ? e.emailEmUso : e.erroSalvar)
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <CampoEquipe rotulo={e.nome} obrigatorio>
        {(id) => <Entrada id={id} value={nome} onChange={(ev) => setNome(ev.target.value)} maxLength={120} autoComplete="off" required autoFocus />}
      </CampoEquipe>

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoEquipe rotulo={e.funcao} obrigatorio>
          {(id) => (
            <select id={id} value={papel} onChange={(ev) => setPapel(ev.target.value as Papel)} disabled={ehDono} className={estiloEntrada}>
              {(ehDono ? (['dono'] as Papel[]) : [...FUNCOES_EQUIPE]).map((p) => (
                <option key={p} value={p}>{t.comum.papeis[p]}</option>
              ))}
            </select>
          )}
        </CampoEquipe>
        <CampoEquipe rotulo={e.comissao}>
          {(id) => (
            <div className="relative">
              <Entrada id={id} inputMode="decimal" value={comissao} onChange={(ev) => setComissao(ev.target.value.replace(/[^\d,.]/g, ''))} className="pr-8 tabular-nums" />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500">%</span>
            </div>
          )}
        </CampoEquipe>
      </div>
      <p className="-mt-2 text-xs text-slate-500">{e.comissaoAjuda}</p>

      {profissionalSaude && (
        <CampoEquipe rotulo={e.registro}>
          {(id) => <Entrada id={id} value={registro} onChange={(ev) => setRegistro(ev.target.value)} placeholder={e.registroPh} maxLength={60} />}
        </CampoEquipe>
      )}

      <CampoEquipe rotulo={e.email} obrigatorio={novo} ajuda={novo ? undefined : e.emailFixo}>
        {(id) => <Entrada id={id} type="email" value={email} onChange={(ev) => setEmail(ev.target.value)} disabled={!novo} maxLength={200} autoComplete="off" required={novo} />}
      </CampoEquipe>

      {novo && (
        <CampoEquipe rotulo={e.senha} obrigatorio ajuda={e.senhaAjuda}>
          {(id) => <Entrada id={id} type="password" value={senha} onChange={(ev) => setSenha(ev.target.value)} autoComplete="new-password" minLength={6} required />}
        </CampoEquipe>
      )}

      <div className="flex gap-2 rounded-lg bg-brand-soft px-3 py-2.5 text-xs text-slate-700">
        <Info className="mt-0.5 size-4 shrink-0 text-brand-texto" aria-hidden />
        <p>{novo ? e.aviso : e.avisoEdicao}</p>
      </div>

      {erro && <Alerta>{erro}</Alerta>}

      <div className="flex justify-end gap-2 pt-1">
        <Botao variante="secundario" onClick={onCancelar}>{t.comum.acoes.cancelar}</Botao>
        <Botao type="submit" carregando={salvando}>{novo ? e.confirmarAdicionar : e.confirmarEditar}</Botao>
      </div>
    </form>
  )
}
