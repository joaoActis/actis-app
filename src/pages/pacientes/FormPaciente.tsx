import { ArrowLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useUsuario } from '../../auth/AuthProvider'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Carregando, Selecao } from '../../components/form'
import { Cartao, TituloPagina } from '../../components/ui'
import { useT } from '../../i18n'
import { useDocumento } from '../../lib/useFirestore'
import { atualizarPaciente, caminhoPacientes, criarPaciente, definirPacienteAtivo, validarPaciente } from '../../pacientes/servicoPacientes'
import { DOMINANCIAS, PACIENTE_VAZIO, SEXOS, type DadosPaciente, type Paciente } from '../../pacientes/tipos'

function Formulario({ inicial, paciente }: { inicial: DadosPaciente; paciente?: Paciente }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const navegar = useNavigate()
  const t = useT()
  const p = t.pacientes
  const [dados, setDados] = useState(inicial)
  const [consentimento, setConsentimento] = useState(false)
  const [erros, setErros] = useState<ReturnType<typeof validarPaciente>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const novo = !paciente

  const opcoesSexo = [{ valor: '', rotulo: '—' }, ...SEXOS.map((s) => ({ valor: s, rotulo: p.sexos[s] ?? s }))]
  const opcoesDominancia = [{ valor: '', rotulo: '' }, ...DOMINANCIAS.map((d) => ({ valor: d, rotulo: p.dominancias[d] ?? d }))]

  const alterar = <K extends keyof DadosPaciente>(campo: K, valor: DadosPaciente[K]) => setDados((d) => ({ ...d, [campo]: valor }))

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const v = validarPaciente(dados)
    setErros(v)
    if (Object.keys(v).length) return
    if (novo && !consentimento) return setErro(p.confirmeConsentimento)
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
        <h2 className="font-semibold">{p.identificacao}</h2>
        <Campo rotulo={p.nomeCompleto} value={dados.nome} onChange={(e) => alterar('nome', e.target.value)} erro={erros.nome} maxLength={120} autoComplete="off" />
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo rotulo={p.nascimento} type="date" value={dados.nascimento ?? ''} onChange={(e) => alterar('nascimento', e.target.value || null)} erro={erros.nascimento} />
          <Selecao rotulo={p.sexo} opcoes={opcoesSexo} value={dados.sexo} onChange={(e) => alterar('sexo', e.target.value)} />
          <Campo rotulo={p.telefone} type="tel" value={dados.telefone} onChange={(e) => alterar('telefone', e.target.value)} autoComplete="off" />
          <Campo rotulo={p.email} type="email" value={dados.email} onChange={(e) => alterar('email', e.target.value)} erro={erros.email} autoComplete="off" />
          <Campo rotulo={p.ocupacao} value={dados.ocupacao} onChange={(e) => alterar('ocupacao', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Selecao rotulo={p.domMMSS} opcoes={opcoesDominancia} value={dados.domMMSS} onChange={(e) => alterar('domMMSS', e.target.value)} />
            <Selecao rotulo={p.domMMII} opcoes={opcoesDominancia} value={dados.domMMII} onChange={(e) => alterar('domMMII', e.target.value)} />
          </div>
        </div>
        <AreaTexto rotulo={p.observacoes} value={dados.observacoes} onChange={(e) => alterar('observacoes', e.target.value)} maxLength={5000} />
      </Cartao>

      {novo && (
        <Cartao>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={consentimento} onChange={(e) => setConsentimento(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-brand" />
            <span>
              <span className="font-medium">{p.consentimento}</span>
              <span className="mt-1 block text-slate-600">{p.textoConsentimento}</span>
            </span>
          </label>
        </Cartao>
      )}

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" carregando={salvando}>{novo ? p.cadastrar : p.salvarAlteracoes}</Botao>
        <Botao variante="secundario" onClick={() => navegar(-1)}>{t.comum.acoes.cancelar}</Botao>
        {paciente && (
          <Botao variante="secundario" className="sm:ml-auto" onClick={alternarArquivo}>
            {paciente.ativo ? p.arquivar : p.reativar}
          </Botao>
        )}
      </div>
    </form>
  )
}

export function FormPaciente() {
  const { pacienteId } = useParams()
  const { clinica } = useClinica()
  const t = useT()
  const { dados: paciente, carregando } = useDocumento<Paciente>(pacienteId ? `${caminhoPacientes(clinica.id)}/${pacienteId}` : null)

  if (pacienteId && carregando) return <Carregando />
  if (pacienteId && !paciente) return <Alerta>{t.pacientes.naoEncontrado}</Alerta>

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
        <ArrowLeft className="size-4" aria-hidden /> {t.comum.acoes.voltar}
      </Link>
      <TituloPagina titulo={paciente ? t.pacientes.editarPaciente : t.pacientes.novoPaciente} />
      <Formulario key={paciente?.id ?? 'novo'} inicial={inicial} paciente={paciente ?? undefined} />
    </div>
  )
}
