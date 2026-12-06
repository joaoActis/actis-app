import { ArrowLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useUsuario } from '../../auth/AuthProvider'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Carregando, Selecao } from '../../components/form'
import { Cartao, TituloPagina } from '../../components/ui'
import { useDocumento } from '../../lib/useFirestore'
import { atualizarPaciente, caminhoPacientes, criarPaciente, definirPacienteAtivo, validarPaciente } from '../../pacientes/servicoPacientes'
import { OPCOES_DOMINANCIA, OPCOES_SEXO, PACIENTE_VAZIO, TEXTO_CONSENTIMENTO, type DadosPaciente, type Paciente } from '../../pacientes/tipos'

function Formulario({ inicial, paciente }: { inicial: DadosPaciente; paciente?: Paciente }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const navegar = useNavigate()
  const [dados, setDados] = useState(inicial)
  const [consentimento, setConsentimento] = useState(false)
  const [erros, setErros] = useState<ReturnType<typeof validarPaciente>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const novo = !paciente

  const alterar = <K extends keyof DadosPaciente>(campo: K, valor: DadosPaciente[K]) => setDados((d) => ({ ...d, [campo]: valor }))

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const v = validarPaciente(dados)
    setErros(v)
    if (Object.keys(v).length) return
    if (novo && !consentimento) return setErro('Confirme o consentimento do paciente para registrar os dados.')
    setErro(null)
    setSalvando(true)
    try {
      const id = novo ? await criarPaciente(clinica.id, usuario.uid, dados) : (await atualizarPaciente(clinica.id, paciente.id, dados), paciente.id)
      navegar(`/pacientes/${id}`, { replace: true })
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  async function alternarArquivo() {
    if (!paciente) return
    await definirPacienteAtivo(clinica.id, paciente.id, !paciente.ativo)
    navegar(paciente.ativo ? '/pacientes' : `/pacientes/${paciente.id}`)
  }

  return (
    <form onSubmit={salvar} noValidate className="space-y-6">
      <Cartao className="space-y-5">
        <h2 className="font-semibold">Identificação</h2>
        <Campo rotulo="Nome completo" value={dados.nome} onChange={(e) => alterar('nome', e.target.value)} erro={erros.nome} maxLength={120} autoComplete="off" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo rotulo="Data de nascimento" type="date" value={dados.nascimento ?? ''} onChange={(e) => alterar('nascimento', e.target.value || null)} erro={erros.nascimento} />
          <Selecao rotulo="Sexo" opcoes={OPCOES_SEXO} value={dados.sexo} onChange={(e) => alterar('sexo', e.target.value)} />
          <Campo rotulo="Telefone" type="tel" value={dados.telefone} onChange={(e) => alterar('telefone', e.target.value)} autoComplete="off" />
          <Campo rotulo="E-mail" type="email" value={dados.email} onChange={(e) => alterar('email', e.target.value)} erro={erros.email} autoComplete="off" />
          <Campo rotulo="Ocupação" value={dados.ocupacao} onChange={(e) => alterar('ocupacao', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Selecao rotulo="Dominância MMSS" opcoes={OPCOES_DOMINANCIA} value={dados.domMMSS} onChange={(e) => alterar('domMMSS', e.target.value)} />
            <Selecao rotulo="Dominância MMII" opcoes={OPCOES_DOMINANCIA} value={dados.domMMII} onChange={(e) => alterar('domMMII', e.target.value)} />
          </div>
        </div>
        <AreaTexto rotulo="Observações" value={dados.observacoes} onChange={(e) => alterar('observacoes', e.target.value)} maxLength={5000} />
      </Cartao>

      {novo && (
        <Cartao>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-brand" />
            <span>
              <span className="font-medium">Consentimento (LGPD)</span>
              <span className="mt-1 block text-slate-600">{TEXTO_CONSENTIMENTO}</span>
            </span>
          </label>
        </Cartao>
      )}

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" carregando={salvando}>{novo ? 'Cadastrar paciente' : 'Salvar alterações'}</Botao>
        <Botao variante="secundario" onClick={() => navegar(-1)}>Cancelar</Botao>
        {paciente && (
          <Botao variante="secundario" className="sm:ml-auto" onClick={alternarArquivo}>
            {paciente.ativo ? 'Arquivar paciente' : 'Reativar paciente'}
          </Botao>
        )}
      </div>
    </form>
  )
}

export function FormPaciente() {
  const { pacienteId } = useParams()
  const { clinica } = useClinica()
  const { dados: paciente, carregando } = useDocumento<Paciente>(pacienteId ? `${caminhoPacientes(clinica.id)}/${pacienteId}` : null)

  if (pacienteId && carregando) return <Carregando />
  if (pacienteId && !paciente) return <Alerta>Paciente não encontrado.</Alerta>

  const inicial: DadosPaciente = paciente
    ? {
        nome: paciente.nome,
        nascimento: paciente.nascimento,
        sexo: paciente.sexo,
        telefone: paciente.telefone,
        email: paciente.email,
        ocupacao: paciente.ocupacao,
        domMMSS: paciente.domMMSS,
        domMMII: paciente.domMMII,
        observacoes: paciente.observacoes,
      }
    : PACIENTE_VAZIO

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={paciente ? `/pacientes/${paciente.id}` : '/pacientes'} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </Link>
      <TituloPagina titulo={paciente ? 'Editar paciente' : 'Novo paciente'} />
      <Formulario key={paciente?.id ?? 'novo'} inicial={inicial} paciente={paciente ?? undefined} />
    </div>
  )
}
