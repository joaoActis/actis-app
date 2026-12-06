import clsx from 'clsx'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUsuario } from '../../auth/AuthProvider'
import { agendarSessoes } from '../../agenda/servicoAgenda'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, Modal, Selecao } from '../../components/form'
import { gerarSerie, MAX_SESSOES_SERIE } from '../../domain/agenda/calculos'
import { DIAS_SEMANA_CURTOS, diaDaSemana, nomeDiaCurto } from '../../domain/agenda/datas'
import { dataBR } from '../../lib/datas'

export interface PedidoAgendamento {
  data: string
  horario: string
  pacienteId?: string
}

const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0] // seg … dom

export function ModalAgendar({
  pedido,
  onFechar,
  pacientes,
}: {
  pedido: PedidoAgendamento | null
  onFechar: () => void
  pacientes: { id: string; nome: string }[]
}) {
  return (
    <Modal aberto={!!pedido} onFechar={onFechar} titulo="Agendar sessão" largura="max-w-lg">
      {pedido && <FormAgendar key={`${pedido.data}${pedido.horario}${pedido.pacienteId}`} pedido={pedido} onFechar={onFechar} pacientes={pacientes} />}
    </Modal>
  )
}

function FormAgendar({ pedido, onFechar, pacientes }: { pedido: PedidoAgendamento; onFechar: () => void; pacientes: { id: string; nome: string }[] }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const navigate = useNavigate()
  const [pacienteId, setPacienteId] = useState(pedido.pacienteId ?? '')
  const [data, setData] = useState(pedido.data)
  const [horario, setHorario] = useState(pedido.horario)
  const [duracao, setDuracao] = useState('50')
  const [repetir, setRepetir] = useState(false)
  const [dias, setDias] = useState<number[]>([diaDaSemana(pedido.data)])
  const [quantidade, setQuantidade] = useState('12')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  let datas: string[] = []
  let erroSerie = ''
  if (data && horario) {
    try {
      datas = repetir ? gerarSerie(data, dias, horario, Number(quantidade)) : [`${data}T${horario}`]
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
    if (!paciente) return setErro('Escolha o paciente.')
    if (!Number.isInteger(min) || min < 5 || min > 480) return setErro('A duração deve ser entre 5 e 480 minutos.')
    if (erroSerie || !datas.length) return setErro(erroSerie || 'Informe data e horário.')
    setSalvando(true)
    try {
      const ids = await agendarSessoes(clinica.id, usuario.uid, { pacienteId: paciente.id, pacienteNome: paciente.nome, fisioId: usuario.uid, duracaoMin: min }, datas)
      onFechar()
      if (ids.length === 1) navigate(`/agenda/sessoes/${ids[0]}`)
    } catch {
      setErro('Não foi possível agendar. Verifique sua conexão e tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Selecao
        rotulo="Paciente"
        value={pacienteId}
        onChange={(e) => setPacienteId(e.target.value)}
        opcoes={[{ valor: '', rotulo: 'Escolha o paciente' }, ...pacientes.map((p) => ({ valor: p.id, rotulo: p.nome }))]}
        required
      />
      {!pacientes.length && <Alerta tipo="info">Cadastre um paciente antes de agendar.</Alerta>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Campo rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} required className="col-span-2 sm:col-span-1" />
        <Campo rotulo="Horário" type="time" step={300} value={horario} onChange={(e) => setHorario(e.target.value)} required />
        <Campo rotulo="Duração (min)" type="number" inputMode="numeric" min={5} max={480} value={duracao} onChange={(e) => setDuracao(e.target.value)} required />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" checked={repetir} onChange={(e) => {
            setRepetir(e.target.checked)
            if (e.target.checked && data) setDias([diaDaSemana(data)])
          }} className="size-4 accent-[var(--brand)]" />
        Repetir (série de sessões)
      </label>

      {repetir && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">Dias da semana</legend>
            <div className="flex flex-wrap gap-1.5">
              {ORDEM_DIAS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={dias.includes(d)}
                  onClick={() => alternarDia(d)}
                  className={clsx(
                    'min-w-11 rounded-lg border px-2 py-1.5 text-sm font-medium',
                    dias.includes(d) ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                  )}
                >
                  {DIAS_SEMANA_CURTOS[d]}
                </button>
              ))}
            </div>
          </fieldset>
          <Campo
            rotulo="Quantidade de sessões"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SESSOES_SERIE}
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            ajuda="Ex.: pacote de 12 sessões, 3x por semana."
          />
        </div>
      )}

      {erroSerie ? (
        <Alerta>{erroSerie}</Alerta>
      ) : (
        datas.length > 0 && (
          <p className="text-sm text-slate-600">
            {datas.length === 1 ? (
              <>Sessão em {nomeDiaCurto(datas[0])}, {dataBR(datas[0].slice(0, 10))} às {horario}.</>
            ) : (
              <>
                {datas.length} sessões de {dataBR(datas[0].slice(0, 10))} a {dataBR(datas[datas.length - 1].slice(0, 10))}, às {horario}.
              </>
            )}
          </p>
        )
      )}

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando} disabled={!pacientes.length}>
          {datas.length > 1 ? `Agendar ${datas.length} sessões` : 'Agendar'}
        </Botao>
      </div>
    </form>
  )
}
