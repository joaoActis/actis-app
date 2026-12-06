import clsx from 'clsx'
import { ArrowLeft, CalendarClock, Repeat2, Trash2 } from 'lucide-react'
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
import type { SessaoAgenda } from '../../domain/agenda/tipos'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { ROTULO_STATUS } from '../../domain/financeiro/tipos'
import { dataBR } from '../../lib/datas'
import { useDocumento } from '../../lib/useFirestore'
import { EditorPrescricao } from './EditorPrescricao'

type Rascunho = Pick<SessaoAgenda, 'status' | 'evolucaoTexto' | 'prescricao' | 'dorAntes' | 'dorDepois' | 'pse' | 'duracaoMin'>

function rascunhoDe(s: SessaoAgenda): Rascunho {
  return {
    status: s.status,
    evolucaoTexto: s.evolucaoTexto ?? '',
    prescricao: s.prescricao ?? [],
    dorAntes: s.dorAntes ?? null,
    dorDepois: s.dorDepois ?? null,
    pse: s.pse ?? null,
    duracaoMin: s.duracaoMin,
  }
}

export function PaginaSessao() {
  const { sessaoId = '' } = useParams()
  const { clinica } = useClinica()
  const { dados: sessao, carregando } = useDocumento<SessaoAgenda>(`${caminhoSessoes(clinica.id)}/${sessaoId}`)
  if (carregando) return <Carregando />
  if (!sessao) return <Alerta>Sessão não encontrada. Ela pode ter sido excluída.</Alerta>
  return <EditorSessao key={sessao.id} sessao={sessao} />
}

function EditorSessao({ sessao }: { sessao: SessaoAgenda }) {
  const { clinica, membro } = useClinica()
  const usuario = useUsuario()
  const navigate = useNavigate()
  const [original, setOriginal] = useState(() => rascunhoDe(sessao))
  const [r, setR] = useState(original)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: 'erro' | 'sucesso'; texto: string } | null>(null)
  const [remarcando, setRemarcando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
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
    if (window.confirm('Há alterações não salvas nesta sessão. Sair mesmo assim?')) bloqueio.proceed()
    else bloqueio.reset()
  }, [bloqueio])
  useEffect(() => {
    if (!alterado) return
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [alterado])

  const anterior = doPaciente.find((s) => s.inicio < sessao.inicio && s.id !== sessao.id && s.prescricao?.length)
  const carga = cargaDaSessao(r.pse, r.duracaoMin)
  const data = sessao.inicio.slice(0, 10)

  async function salvar(ev?: FormEvent) {
    ev?.preventDefault()
    if (!Number.isInteger(r.duracaoMin) || r.duracaoMin < 5 || r.duracaoMin > 480) {
      setMensagem({ tipo: 'erro', texto: 'A duração deve ser entre 5 e 480 minutos.' })
      return
    }
    setSalvando(true)
    setMensagem(null)
    try {
      const prescricao = r.prescricao.filter((p) => p.exercicio.trim())
      await atualizarSessao(clinica.id, sessao.id, { ...r, prescricao })
      const salvo = { ...r, prescricao }
      setOriginal(salvo)
      setR(salvo)
      setMensagem({ tipo: 'sucesso', texto: 'Sessão salva.' })
    } catch {
      setMensagem({
        tipo: 'erro',
        texto: r.status !== original.status
          ? 'Não foi possível salvar. Se o mês desta sessão já foi fechado, o status não pode mudar (reabra o mês em Relatórios).'
          : 'Não foi possível salvar. Verifique sua conexão e tente novamente.',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
    <form onSubmit={salvar}>
      <Link to={`/agenda?data=${data}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Agenda
      </Link>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            <Link to={`/pacientes/${sessao.pacienteId}/evolucoes`} className="hover:underline">{sessao.pacienteNome}</Link>
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>
              {nomeDiaLongo(data)}, {dataBR(data)} · {hora(sessao.inicio)}–{hora(somarMinutos(sessao.inicio, r.duracaoMin))}
            </span>
            <ChipStatus status={original.status} />
          </p>
        </div>
        {!somenteLeitura && (
          <div className="flex flex-wrap gap-2">
            <Botao variante="secundario" onClick={() => setRemarcando(true)} disabled={alterado} title={alterado ? 'Salve as alterações antes de remarcar' : undefined}>
              <Repeat2 className="size-4" aria-hidden /> Remarcar
            </Botao>
            {original.status === 'agendada' && (
              <Botao variante="secundario" onClick={() => setExcluindo(true)} className="text-red-700">
                <Trash2 className="size-4" aria-hidden /> Excluir
              </Botao>
            )}
          </div>
        )}
      </div>

      {sessao.status === 'remarcada' && (
        <div className="mb-4">
          <Alerta tipo="info">
            Esta sessão foi remarcada e não pode mais ser editada.{' '}
            {sessao.remarcadaParaId && <Link to={`/agenda/sessoes/${sessao.remarcadaParaId}`} className="font-medium underline">Abrir a nova sessão</Link>}
          </Alerta>
        </div>
      )}
      {sessao.remarcadaDeId && (
        <p className="mb-4 text-sm text-slate-600">
          <Repeat2 className="mr-1 inline size-4 align-text-bottom" aria-hidden />
          Remarcada de outra data. <Link to={`/agenda/sessoes/${sessao.remarcadaDeId}`} className="font-medium text-brand hover:underline">Ver sessão original</Link>
        </p>
      )}

      <fieldset disabled={somenteLeitura} className="space-y-5">
        <Cartao>
          <h2 className="mb-3 font-semibold">Como foi a sessão?</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Status da sessão">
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
                  {ROTULO_STATUS[s]}
                </button>
              )
            })}
          </div>
          {r.status === 'falta_cobrada' && <p className="mt-2 text-xs text-slate-500">Falta cobrada consome uma sessão do pacote e entra no faturamento e na comissão.</p>}
          {membro.papel === 'dono' && (
            <p className="mt-3 text-xs text-slate-500">
              {sessao.pacoteId ? 'Sessão de pacote' : 'Sessão avulsa'}
              {(sessao.valorSessaoCentavos ?? 0) > 0 && ` · ${formatarReais(sessao.valorSessaoCentavos ?? 0)}`}
              {' · '}
              <Link to={`/pacientes/${sessao.pacienteId}/financeiro`} className="underline">financeiro do paciente</Link>
            </p>
          )}
        </Cartao>

        <Cartao>
          <h2 className="mb-3 font-semibold">Evolução</h2>
          <AreaTexto
            rotulo="Texto livre"
            rows={7}
            value={r.evolucaoTexto}
            onChange={(e) => set({ evolucaoTexto: e.target.value })}
            maxLength={20000}
            placeholder="Como o paciente chegou, o que foi feito, respostas ao tratamento, orientações…"
          />
        </Cartao>

        <Cartao>
          <h2 className="mb-3 font-semibold">Prescrição</h2>
          <EditorPrescricao
            itens={r.prescricao}
            onChange={(prescricao) => set({ prescricao })}
            anterior={anterior ? { data: anterior.inicio.slice(0, 10), itens: anterior.prescricao } : undefined}
          />
        </Cartao>

        <Cartao>
          <h2 className="mb-3 font-semibold">Dor e carga</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <EntradaNumero rotulo="Dor antes (0–10)" valor={r.dorAntes} onChange={(v) => set({ dorAntes: v })} min={0} max={10} />
            <EntradaNumero rotulo="Dor depois (0–10)" valor={r.dorDepois} onChange={(v) => set({ dorDepois: v })} min={0} max={10} />
            <EntradaNumero rotulo="PSE da sessão (0–10)" valor={r.pse} onChange={(v) => set({ pse: v })} min={0} max={10} />
            <EntradaNumero rotulo="Duração" sufixo="min" valor={r.duracaoMin} onChange={(v) => set({ duracaoMin: v == null ? 0 : Math.round(v) })} min={0} max={480} />
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Carga da sessão (PSE × minutos):{' '}
            <strong className="tabular-nums text-slate-900">{carga == null ? '—' : `${carga.toLocaleString('pt-BR')} UA`}</strong>
          </p>
        </Cartao>
      </fieldset>

      {!somenteLeitura && (
        <div className="sticky bottom-2 z-[5] mt-6 flex items-center justify-end gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
          {mensagem ? (
            <span role="status" className={clsx('text-sm', mensagem.tipo === 'erro' ? 'text-red-700' : 'text-emerald-700')}>{mensagem.texto}</span>
          ) : (
            alterado && <span className="text-sm text-amber-700">Alterações não salvas</span>
          )}
          <Botao type="submit" carregando={salvando} disabled={!alterado}>Salvar sessão</Botao>
        </div>
      )}
    </form>

      <ModalRemarcar aberto={remarcando} onFechar={() => setRemarcando(false)} sessao={sessao} uid={usuario.uid} onRemarcada={(id) => navigate(`/agenda/sessoes/${id}`)} />
      <Modal aberto={excluindo} onFechar={() => setExcluindo(false)} titulo="Excluir sessão?" largura="max-w-md">
        <p className="text-sm text-slate-600">
          A sessão de {sessao.pacienteNome} em {dataBR(data)} às {hora(sessao.inicio)} será apagada. Use isto só para agendamentos feitos por engano — para faltas, marque o status.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Botao variante="secundario" onClick={() => setExcluindo(false)}>Cancelar</Botao>
          <Botao
            className="bg-red-700 hover:bg-red-800"
            onClick={async () => {
              await excluirSessao(clinica.id, sessao.id)
              navigate(`/agenda?data=${data}`, { replace: true })
            }}
          >
            Excluir
          </Botao>
        </div>
      </Modal>
    </>
  )
}

function ModalRemarcar({ aberto, onFechar, sessao, uid, onRemarcada }: { aberto: boolean; onFechar: () => void; sessao: SessaoAgenda; uid: string; onRemarcada: (id: string) => void }) {
  const { clinica } = useClinica()
  const [data, setData] = useState(sessao.inicio.slice(0, 10))
  const [horario, setHorario] = useState(hora(sessao.inicio))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const novo = `${data}T${horario}`

  async function confirmar() {
    if (!data || !horario) return setErro('Informe a nova data e o horário.')
    if (novo === sessao.inicio) return setErro('Escolha uma data ou horário diferente.')
    setSalvando(true)
    setErro('')
    try {
      const id = await remarcarSessao(clinica.id, uid, sessao, novo)
      onFechar()
      onRemarcada(id)
    } catch {
      setErro('Não foi possível remarcar. Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Remarcar sessão" largura="max-w-md">
      <p className="mb-4 flex items-center gap-2 text-sm text-slate-600">
        <CalendarClock className="size-4 shrink-0" aria-hidden />
        A sessão atual fica marcada como “Remarcada” (não consome o pacote) e uma nova é criada.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Nova data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        <Campo rotulo="Horário" type="time" step={300} value={horario} onChange={(e) => setHorario(e.target.value)} />
      </div>
      {erro && <div className="mt-3"><Alerta>{erro}</Alerta></div>}
      <div className="mt-5 flex justify-end gap-2">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao carregando={salvando} onClick={confirmar}>Remarcar</Botao>
      </div>
    </Modal>
  )
}
