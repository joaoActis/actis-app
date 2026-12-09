import clsx from 'clsx'
import { ArrowLeft, CalendarClock, ClipboardList, Repeat2, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPaciente } from '../../agenda/hooks'
import { atualizarSessao, caminhoSessoes, excluirSessao, remarcarSessao } from '../../agenda/servicoAgenda'
import { ChipStatus, ESTILO_STATUS, ORDEM_STATUS } from '../../agenda/status'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Carregando, EntradaNumero, Modal } from '../../components/form'
import { Cartao } from '../../components/ui'
import { cargaDaSessao } from '../../domain/agenda/calculos'
import { hora, nomeDiaLongo, somarMinutos } from '../../domain/agenda/datas'
import { temPrescricao } from '../../domain/agenda/prescricao'
import type { SessaoAgenda } from '../../domain/agenda/tipos'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { localeAtual, useT } from '../../i18n'
import { formatarData } from '../../lib/datas'
import { useDocumento } from '../../lib/useFirestore'
import { BotaoPdf } from '../../components/BotaoPdf'
import { ModalPrescricao } from './ModalPrescricao'
import { ResumoPrescricao } from './ResumoPrescricao'

// A prescrição não entra aqui: ela é registrada e salva na janela própria (ModalPrescricao).
type Rascunho = Pick<SessaoAgenda, 'status' | 'evolucaoTexto' | 'dorAntes' | 'dorDepois' | 'pse' | 'duracaoMin'>

function rascunhoDe(s: SessaoAgenda): Rascunho {
  return {
    status: s.status,
    evolucaoTexto: s.evolucaoTexto ?? '',
    dorAntes: s.dorAntes ?? null,
    dorDepois: s.dorDepois ?? null,
    pse: s.pse ?? null,
    duracaoMin: s.duracaoMin,
  }
}

export function PaginaSessao() {
  const { sessaoId = '' } = useParams()
  const { clinica } = useClinica()
  const t = useT()
  const { dados: sessao, carregando } = useDocumento<SessaoAgenda>(`${caminhoSessoes(clinica.id)}/${sessaoId}`)
  if (carregando) return <Carregando />
  if (!sessao) return <Alerta>{t.agenda.naoEncontrada}</Alerta>
  return <EditorSessao key={sessao.id} sessao={sessao} />
}

function EditorSessao({ sessao }: { sessao: SessaoAgenda }) {
  const { clinica, membro } = useClinica()
  const usuario = useUsuario()
  const navigate = useNavigate()
  const t = useT()
  const a = t.agenda
  const [original, setOriginal] = useState(() => rascunhoDe(sessao))
  const [r, setR] = useState(original)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)
  const [remarcando, setRemarcando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [prescrevendo, setPrescrevendo] = useState(false)
  const { dados: doPaciente } = useSessoesPaciente(clinica.id, sessao.pacienteId)

  const alterado = JSON.stringify(r) !== JSON.stringify(original)
  const somenteLeitura = sessao.status === 'remarcada'
  const set = (parcial: Partial<Rascunho>) => {
    setMensagem(null)
    setR((atual) => ({ ...atual, ...parcial }))
  }

  // Avisa antes de sair com alterações não salvas.
  const bloqueio = useBlocker(({ currentLocation, nextLocation }) => alterado && !salvando && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (bloqueio.state !== 'blocked') return
    if (window.confirm(a.naoSalvasSessao)) bloqueio.proceed()
    else bloqueio.reset()
  }, [bloqueio, a.naoSalvasSessao])
  useEffect(() => {
    if (!alterado) return
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [alterado])

  const anterior = doPaciente.find((s) => s.inicio < sessao.inicio && s.id !== sessao.id && temPrescricao(s))
  const carga = cargaDaSessao(r.pse, r.duracaoMin)
  const data = sessao.inicio.slice(0, 10)

  async function salvar(ev?: FormEvent) {
    ev?.preventDefault()
    if (!Number.isInteger(r.duracaoMin) || r.duracaoMin < 5 || r.duracaoMin > 480) {
      setMensagem({ tipo: 'erro', texto: a.duracaoInvalida })
      return
    }
    setSalvando(true)
    setMensagem(null)
    try {
      await atualizarSessao(clinica.id, sessao.id, r)
      setOriginal(r)
      setMensagem({ tipo: 'sucesso', texto: a.sessaoSalva })
    } catch {
      setMensagem({ tipo: 'erro', texto: r.status !== original.status ? a.erroStatusFechado : a.erroSalvarConexao })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <form onSubmit={salvar}>
        <Link to={`/agenda?data=${data}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> {t.comum.nav.agenda}
        </Link>

        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              <Link to={`/pacientes/${sessao.pacienteId}/evolucoes`} className="hover:underline">{sessao.pacienteNome}</Link>
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span>
                {nomeDiaLongo(data)}, {formatarData(data)} · {hora(sessao.inicio)}–{hora(somarMinutos(sessao.inicio, r.duracaoMin))}
              </span>
              <ChipStatus status={original.status} />
            </p>
          </div>
          {!somenteLeitura && (
            <div className="flex flex-wrap gap-2">
              <Botao variante="secundario" onClick={() => setRemarcando(true)} disabled={alterado} title={alterado ? a.salveAntes : undefined}>
                <Repeat2 className="size-4" aria-hidden /> {a.remarcar}
              </Botao>
              {original.status === 'agendada' && (
                <Botao variante="secundario" onClick={() => setExcluindo(true)} className="text-red-700">
                  <Trash2 className="size-4" aria-hidden /> {t.comum.acoes.excluir}
                </Botao>
              )}
            </div>
          )}
        </div>

        {sessao.status === 'remarcada' && (
          <div className="mb-4">
            <Alerta tipo="info">
              {a.foiRemarcada}{' '}
              {sessao.remarcadaParaId && <Link to={`/agenda/sessoes/${sessao.remarcadaParaId}`} className="font-medium underline">{a.abrirNova}</Link>}
            </Alerta>
          </div>
        )}
        {sessao.remarcadaDeId && (
          <p className="mb-4 text-sm text-slate-600">
            <Repeat2 className="mr-1 inline size-4 align-text-bottom" aria-hidden />
            {a.remarcadaDe} <Link to={`/agenda/sessoes/${sessao.remarcadaDeId}`} className="font-medium text-brand-texto hover:underline">{a.verOriginal}</Link>
          </p>
        )}

        <fieldset disabled={somenteLeitura} className="space-y-5">
          <Cartao>
            <h2 className="mb-3 font-semibold">{a.comoFoi}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={a.statusSessao}>
              {ORDEM_STATUS.map((s) => {
                const { icone: Icone, bloco } = ESTILO_STATUS[s]
                const ativo = r.status === s
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => set({ status: s })}
                    className={clsx(
                      'flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-medium',
                      ativo ? clsx(bloco, 'border-current') : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    <Icone className="size-5 shrink-0" aria-hidden />
                    {t.comum.status[s]}
                  </button>
                )
              })}
            </div>
            {r.status === 'falta_cobrada' && <p className="mt-2 text-xs text-slate-500">{a.faltaCobradaNota}</p>}
            {membro.papel === 'dono' && (
              <p className="mt-3 text-xs text-slate-500">
                {sessao.pacoteId ? a.sessaoDePacote : a.sessaoAvulsa}
                {(sessao.valorSessaoCentavos ?? 0) > 0 && ` · ${formatarReais(sessao.valorSessaoCentavos ?? 0)}`}
                {' · '}
                <Link to={`/pacientes/${sessao.pacienteId}/financeiro`} className="underline">{a.financeiroPaciente}</Link>
              </p>
            )}
          </Cartao>

          <Cartao>
            <h2 className="mb-3 font-semibold">{a.evolucao}</h2>
            <AreaTexto
              rotulo={a.textoLivre}
              rows={7}
              value={r.evolucaoTexto}
              onChange={(e) => set({ evolucaoTexto: e.target.value })}
              maxLength={20000}
              placeholder={a.evolucaoPlaceholder}
            />
          </Cartao>

          <Cartao>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{a.prescricao}</h2>
              <div className="flex flex-wrap items-center gap-2">
              <BotaoPdf
                rotulo={t.pdf.exportarPdf}
                gerar={async () => {
                  const { baixarPdfSessao } = await import('../../pdf/relatorioSessoes')
                  await baixarPdfSessao({ clinica, pacienteNome: sessao.pacienteNome, sessao, responsavel: { nome: membro.nome, registro: membro.registro } })
                }}
              />
              <Botao variante={temPrescricao(sessao) ? 'secundario' : 'primario'} onClick={() => setPrescrevendo(true)}>
                <ClipboardList className="size-4" aria-hidden /> {temPrescricao(sessao) ? a.editarPrescricao : a.registrarPrescricao}
              </Botao>
              </div>
            </div>
            <ResumoPrescricao sessao={sessao} />
          </Cartao>

          <Cartao>
            <h2 className="mb-3 font-semibold">{a.dorCarga}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <EntradaNumero rotulo={a.dorAntes} valor={r.dorAntes} onChange={(v) => set({ dorAntes: v })} min={0} max={10} />
              <EntradaNumero rotulo={a.dorDepois} valor={r.dorDepois} onChange={(v) => set({ dorDepois: v })} min={0} max={10} />
              <EntradaNumero rotulo={a.pseSessao} valor={r.pse} onChange={(v) => set({ pse: v })} min={0} max={10} />
              <EntradaNumero rotulo={a.duracao} sufixo="min" valor={r.duracaoMin} onChange={(v) => set({ duracaoMin: v == null ? 0 : Math.round(v) })} min={0} max={480} />
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {a.cargaSessao}{' '}
              <strong className="tabular-nums text-slate-900">{carga == null ? '—' : `${carga.toLocaleString(localeAtual())} ${a.ua}`}</strong>
            </p>
          </Cartao>
        </fieldset>

        {!somenteLeitura && (
          <div className="sticky bottom-2 z-[5] mt-6 flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
            {mensagem ? (
              <span role="status" className={clsx('text-sm', mensagem.tipo === 'erro' ? 'text-red-700' : 'text-emerald-700')}>{mensagem.texto}</span>
            ) : (
              alterado && <span className="text-sm text-amber-700">{a.naoSalvas}</span>
            )}
            <Botao type="submit" carregando={salvando} disabled={!alterado}>{a.salvarSessao}</Botao>
          </div>
        )}
      </form>

      <ModalPrescricao aberto={prescrevendo} onFechar={() => setPrescrevendo(false)} sessao={sessao} anterior={anterior} onSalvo={() => setMensagem({ tipo: 'sucesso', texto: a.prescricaoSalva })} />
      <ModalRemarcar aberto={remarcando} onFechar={() => setRemarcando(false)} sessao={sessao} uid={usuario.uid} onRemarcada={(id) => navigate(`/agenda/sessoes/${id}`)} />
      <Modal aberto={excluindo} onFechar={() => setExcluindo(false)} titulo={a.excluirSessao} largura="max-w-md">
        <p className="text-sm text-slate-600">{a.excluirTexto(sessao.pacienteNome, formatarData(data), hora(sessao.inicio))}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Botao variante="secundario" onClick={() => setExcluindo(false)}>{t.comum.acoes.cancelar}</Botao>
          <Botao
            className="bg-red-700 hover:bg-red-800"
            onClick={async () => {
              await excluirSessao(clinica.id, sessao.id)
              navigate(`/agenda?data=${data}`, { replace: true })
            }}
          >
            {t.comum.acoes.excluir}
          </Botao>
        </div>
      </Modal>
    </>
  )
}

function ModalRemarcar({ aberto, onFechar, sessao, uid, onRemarcada }: { aberto: boolean; onFechar: () => void; sessao: SessaoAgenda; uid: string; onRemarcada: (id: string) => void }) {
  const { clinica } = useClinica()
  const t = useT()
  const a = t.agenda
  const [data, setData] = useState(sessao.inicio.slice(0, 10))
  const [horario, setHorario] = useState(hora(sessao.inicio))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const novo = `${data}T${horario}`

  async function confirmar() {
    if (!data || !horario) return setErro(a.informeNovaData)
    if (novo === sessao.inicio) return setErro(a.dataDiferente)
    setSalvando(true)
    setErro('')
    try {
      const id = await remarcarSessao(clinica.id, uid, sessao, novo)
      onFechar()
      onRemarcada(id)
    } catch {
      setErro(a.erroRemarcar)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={a.remarcarSessao} largura="max-w-md">
      <p className="mb-4 flex items-center gap-2 text-sm text-slate-600">
        <CalendarClock className="size-4 shrink-0" aria-hidden />
        {a.remarcarExplicacao}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo={a.novaData} type="date" value={data} onChange={(e) => setData(e.target.value)} />
        <Campo rotulo={a.horario} type="time" step={300} value={horario} onChange={(e) => setHorario(e.target.value)} />
      </div>
      {erro && <div className="mt-3"><Alerta>{erro}</Alerta></div>}
      <div className="mt-5 flex justify-end gap-2">
        <Botao variante="secundario" onClick={onFechar}>{t.comum.acoes.cancelar}</Botao>
        <Botao carregando={salvando} onClick={confirmar}>{a.remarcar}</Botao>
      </div>
    </Modal>
  )
}
