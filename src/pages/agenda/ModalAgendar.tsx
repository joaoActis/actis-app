import clsx from 'clsx'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { useSessoesPaciente } from '../../agenda/hooks'
import { agendarSessoes } from '../../agenda/servicoAgenda'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, EntradaDinheiro, Modal, Selecao } from '../../components/form'
import { gerarSerie, MAX_SESSOES_SERIE } from '../../domain/agenda/calculos'
import { diaDaSemana, diasSemanaCurtos, nomeDiaCurto } from '../../domain/agenda/datas'
import { formatarReais } from '../../domain/financeiro/dinheiro'
import { ocupaVaga, valoresParaNovasSessoes } from '../../domain/financeiro/sessoes'
import { usePacotesPaciente } from '../../financeiro/hooks'
import { useT } from '../../i18n'
import { formatarData } from '../../lib/datas'

export interface PedidoAgendamento {
  data: string
  horario: string
  pacienteId?: string
  /** Já escolhe o pacote e abre como série com esta quantidade. */
  pacoteId?: string
  quantidade?: number
}

const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0] // seg … dom
const AVULSA = '__avulsa__'

export function ModalAgendar({
  pedido,
  onFechar,
  pacientes,
}: {
  pedido: PedidoAgendamento | null
  onFechar: () => void
  pacientes: { id: string; nome: string }[]
}) {
  const t = useT()
  return (
    <Modal aberto={!!pedido} onFechar={onFechar} titulo={t.agenda.agendarSessao} largura="max-w-lg">
      {pedido && <FormAgendar key={JSON.stringify(pedido)} pedido={pedido} onFechar={onFechar} pacientes={pacientes} />}
    </Modal>
  )
}

function FormAgendar({ pedido, onFechar, pacientes }: { pedido: PedidoAgendamento; onFechar: () => void; pacientes: { id: string; nome: string }[] }) {
  const { clinica, membro } = useClinica()
  const usuario = useUsuario()
  const navigate = useNavigate()
  const t = useT()
  const a = t.agenda
  const ehDono = membro.papel === 'dono'
  const [pacienteId, setPacienteId] = useState(pedido.pacienteId ?? '')
  const [data, setData] = useState(pedido.data)
  const [horario, setHorario] = useState(pedido.horario)
  const [duracao, setDuracao] = useState('50')
  const [repetir, setRepetir] = useState(!!pedido.quantidade && pedido.quantidade > 1)
  const [dias, setDias] = useState<number[]>([diaDaSemana(pedido.data)])
  const [quantidade, setQuantidade] = useState(String(pedido.quantidade ?? 12))
  const [cobranca, setCobranca] = useState(pedido.pacoteId ?? '')
  const [valorAvulsa, setValorAvulsa] = useState<number | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const { dados: pacotes } = usePacotesPaciente(clinica.id, pacienteId, ehDono)
  const { dados: sessoesPaciente } = useSessoesPaciente(clinica.id, pacienteId)
  const vagas = (pacoteId: string) => sessoesPaciente.filter((s) => s.pacoteId === pacoteId && ocupaVaga(s.status)).map((s) => s.valorSessaoCentavos ?? 0)
  const pacotesComVaga = pacotes.filter((p) => p.qtdSessoes - vagas(p.id).length > 0 || p.id === cobranca)
  // Sugere o pacote mais recente com vagas quando nada foi escolhido.
  const escolha = cobranca || (pacotesComVaga[0]?.id ?? (ehDono ? AVULSA : ''))
  const pacote = pacotes.find((p) => p.id === escolha)

  let datas: string[] = []
  let valores: number[] = []
  let erroSerie = ''
  if (data && horario) {
    try {
      datas = repetir ? gerarSerie(data, dias, horario, Number(quantidade)) : [`${data}T${horario}`]
      if (pacote) valores = valoresParaNovasSessoes(pacote, vagas(pacote.id), datas.length)
      else valores = datas.map(() => (escolha === AVULSA ? (valorAvulsa ?? 0) : 0))
    } catch (e) {
      erroSerie = (e as Error).message
    }
  }

  function alternarDia(d: number) {
    setDias((atual) => (atual.includes(d) ? atual.filter((x) => x !== d) : [...atual, d]))
  }

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const paciente = pacientes.find((p) => p.id === pacienteId)
    const min = Number(duracao)
    if (!paciente) return setErro(a.escolhaPaciente)
    if (!Number.isInteger(min) || min < 5 || min > 480) return setErro(a.duracaoInvalida)
    if (erroSerie || !datas.length) return setErro(erroSerie || a.informeDataHorario)
    if (ehDono && escolha === AVULSA && valorAvulsa == null) return setErro(a.informeValorAvulsa)
    setSalvando(true)
    try {
      const ids = await agendarSessoes(
        clinica.id,
        usuario.uid,
        { pacienteId: paciente.id, pacienteNome: paciente.nome, fisioId: usuario.uid, duracaoMin: min, pacoteId: pacote?.id ?? null, comissaoPct: membro.comissaoPct ?? 0 },
        datas,
        valores,
      )
      onFechar()
      if (ids.length === 1) navigate(`/agenda/sessoes/${ids[0]}`)
    } catch {
      setErro(a.erroAgendar)
      setSalvando(false)
    }
  }

  const curtos = diasSemanaCurtos()

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Selecao
        rotulo={a.paciente}
        value={pacienteId}
        onChange={(e) => {
          setPacienteId(e.target.value)
          setCobranca('')
        }}
        opcoes={[{ valor: '', rotulo: a.escolhaOPaciente }, ...pacientes.map((p) => ({ valor: p.id, rotulo: p.nome }))]}
        required
      />
      {!pacientes.length && <Alerta tipo="info">{a.cadastrePaciente}</Alerta>}

      {ehDono && pacienteId && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Selecao
            rotulo={a.cobranca}
            value={escolha}
            onChange={(e) => setCobranca(e.target.value)}
            opcoes={[
              ...pacotesComVaga.map((p) => ({ valor: p.id, rotulo: a.pacoteVagas(p.descricao || a.pacote, p.qtdSessoes - vagas(p.id).length) })),
              { valor: AVULSA, rotulo: a.sessaoAvulsa },
            ]}
          />
          {escolha === AVULSA && <EntradaDinheiro rotulo={a.valorPorSessao} centavos={valorAvulsa} onChange={setValorAvulsa} />}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Campo rotulo={a.data} type="date" value={data} onChange={(e) => setData(e.target.value)} required className="col-span-2 sm:col-span-1" />
        <Campo rotulo={a.horario} type="time" step={300} value={horario} onChange={(e) => setHorario(e.target.value)} required />
        <Campo rotulo={a.duracaoMin} type="number" inputMode="numeric" min={5} max={480} value={duracao} onChange={(e) => setDuracao(e.target.value)} required />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={repetir}
          onChange={(e) => {
            setRepetir(e.target.checked)
            if (e.target.checked && data) setDias([diaDaSemana(data)])
          }}
          className="size-4 accent-[var(--brand)]"
        />
        {a.repetir}
      </label>

      {repetir && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">{a.diasSemana}</legend>
            <div className="flex flex-wrap gap-1.5">
              {ORDEM_DIAS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={dias.includes(d)}
                  onClick={() => alternarDia(d)}
                  className={clsx(
                    'min-w-11 rounded-lg border px-2 py-1.5 text-sm font-medium',
                    dias.includes(d) ? 'border-brand bg-brand text-on-brand' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                  )}
                >
                  {curtos[d]}
                </button>
              ))}
            </div>
          </fieldset>
          <Campo
            rotulo={a.qtdSessoes}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SESSOES_SERIE}
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            ajuda={a.qtdAjuda}
          />
        </div>
      )}

      {erroSerie ? (
        <Alerta>{erroSerie}</Alerta>
      ) : (
        datas.length > 0 && (
          <p className="text-sm text-slate-600">
            {datas.length === 1
              ? a.resumoUma(nomeDiaCurto(datas[0]), formatarData(datas[0].slice(0, 10)), horario)
              : a.resumoVarias(datas.length, formatarData(datas[0].slice(0, 10)), formatarData(datas[datas.length - 1].slice(0, 10)), horario)}
            {ehDono && valores.some((v) => v > 0) && a.valorPorSessaoResumo(formatarReais(valores[0]))}
          </p>
        )
      )}

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>{t.comum.acoes.cancelar}</Botao>
        <Botao type="submit" carregando={salvando} disabled={!pacientes.length}>
          {datas.length > 1 ? a.agendarN(datas.length) : a.agendar}
        </Botao>
      </div>
    </form>
  )
}
