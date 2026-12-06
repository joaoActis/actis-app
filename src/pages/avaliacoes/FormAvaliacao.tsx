import clsx from 'clsx'
import { ArrowLeft, Plus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useUsuario } from '../../auth/AuthProvider'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Carregando, EntradaNumero, Selecao } from '../../components/form'
import { Cartao } from '../../components/ui'
import { classificacaoImc, idadeEm, imc } from '../../domain/avaliacao/calculos'
import { novaAvaliacao, resultadoVazio } from '../../domain/avaliacao/modelos'
import { ROTULO_CATEGORIA, type Anamnese, type CategoriaTeste, type DadosAvaliacao, type Esporte } from '../../domain/avaliacao/tipos'
import { dataBR, hoje } from '../../lib/datas'
import { salvarAvaliacao } from '../../pacientes/servicoPacientes'
import { usePaciente } from '../pacientes/PerfilPaciente'
import { LinhaTeste } from './LinhaTeste'
import { SeletorTeste } from './SeletorTeste'

const ETAPAS = ['Anamnese', 'Esporte', 'Exame físico', 'Testes'] as const
const NIVEIS = ['', 'Baixo', 'Médio', 'Alto', 'Muito alto']

function Formulario({ inicial, avaliacaoId }: { inicial: DadosAvaliacao; avaliacaoId?: string }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const { paciente } = usePaciente()
  const navegar = useNavigate()
  const [dados, setDados] = useState(inicial)
  const [etapa, setEtapa] = useState(0)
  const [seletorAberto, setSeletorAberto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const an = (campo: keyof Anamnese, valor: Anamnese[keyof Anamnese]) => setDados((d) => ({ ...d, anamnese: { ...d.anamnese, [campo]: valor } }))
  const esp = (campo: keyof Esporte, valor: string) => setDados((d) => ({ ...d, esporte: { ...d.esporte, [campo]: valor } }))
  const valorImc = imc(dados.pesoKg, dados.alturaCm)
  const adicionados = useMemo(() => new Set(dados.testes.map((t) => t.testeId)), [dados.testes])

  async function salvar(ev?: FormEvent) {
    ev?.preventDefault()
    if (!dados.data || dados.data > hoje()) return setErro('Informe uma data de avaliação válida (não pode ser no futuro).')
    setErro(null)
    setSalvando(true)
    try {
      await salvarAvaliacao(clinica.id, paciente.id, usuario.uid, dados, avaliacaoId)
      navegar(`/pacientes/${paciente.id}/avaliacoes`, { replace: true })
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <>
      <form onSubmit={salvar} noValidate>
        <div className="mb-5 flex flex-wrap items-end gap-4">
          <Campo rotulo="Data da avaliação" type="date" value={dados.data} max={hoje()} onChange={(e) => setDados({ ...dados, data: e.target.value })} className="w-48" />
          <Selecao
            rotulo="Tipo"
            className="w-48"
            value={dados.tipo}
            onChange={(e) => setDados({ ...dados, tipo: e.target.value as DadosAvaliacao['tipo'] })}
            opcoes={[{ valor: 'inicial', rotulo: 'Avaliação inicial' }, { valor: 'reavaliacao', rotulo: 'Reavaliação' }]}
          />
        </div>

        <div className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex min-w-max gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
            {ETAPAS.map((nome, i) => (
              <button
                key={nome}
                type="button"
                role="tab"
                aria-selected={etapa === i}
                onClick={() => setEtapa(i)}
                className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', etapa === i ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
              >
                {i + 1}. {nome}
                {nome === 'Testes' && dados.testes.length > 0 && <span className="ml-1.5 text-xs text-slate-500">({dados.testes.length})</span>}
              </button>
            ))}
          </div>
        </div>

        {etapa === 0 && (
          <div className="space-y-6">
            <Cartao className="space-y-4">
              <h2 className="font-semibold">Queixas</h2>
              <AreaTexto rotulo="Queixa principal" value={dados.anamnese.queixaPrincipal} onChange={(e) => an('queixaPrincipal', e.target.value)} />
              <AreaTexto rotulo="Queixas secundárias" value={dados.anamnese.queixasSecundarias} onChange={(e) => an('queixasSecundarias', e.target.value)} />
              <AreaTexto rotulo="Histórico da queixa atual" rows={4} value={dados.anamnese.historicoQueixa} onChange={(e) => an('historicoQueixa', e.target.value)} />
              <AreaTexto rotulo="Histórico de lesões / disfunções" value={dados.anamnese.historicoLesoes} onChange={(e) => an('historicoLesoes', e.target.value)} />
            </Cartao>
            <Cartao className="space-y-4">
              <h2 className="font-semibold">Fatores contextuais</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo rotulo="Medicamentos" value={dados.anamnese.medicamentos} onChange={(e) => an('medicamentos', e.target.value)} />
                <Campo rotulo="Comorbidades" value={dados.anamnese.comorbidades} onChange={(e) => an('comorbidades', e.target.value)} />
                <Campo rotulo="Alimentação" value={dados.anamnese.alimentacao} onChange={(e) => an('alimentacao', e.target.value)} />
                <Selecao rotulo="Etilismo / tabagismo" value={dados.anamnese.habitos} onChange={(e) => an('habitos', e.target.value)} opcoes={['', 'Não', 'Bebida alcoólica', 'Fuma', 'Ambos']} />
                <Selecao rotulo="Nível de estresse" value={dados.anamnese.estresse} onChange={(e) => an('estresse', e.target.value)} opcoes={NIVEIS} />
                <Selecao rotulo="Nível de ansiedade" value={dados.anamnese.ansiedade} onChange={(e) => an('ansiedade', e.target.value)} opcoes={NIVEIS} />
                <EntradaNumero rotulo="Qualidade do sono (0–10)" min={0} max={10} valor={dados.anamnese.sonoQualidade} onChange={(v) => an('sonoQualidade', v)} />
                <Campo rotulo="Média de horas de sono" value={dados.anamnese.sonoHoras} onChange={(e) => an('sonoHoras', e.target.value)} />
                <Selecao rotulo="Acorda durante a noite?" value={dados.anamnese.sonoAcorda} onChange={(e) => an('sonoAcorda', e.target.value)} opcoes={['', 'Não', 'Às vezes', 'Com frequência']} />
              </div>
            </Cartao>
            <Cartao>
              <AreaTexto rotulo="Objetivos e expectativas do paciente" value={dados.anamnese.expectativas} onChange={(e) => an('expectativas', e.target.value)} />
            </Cartao>
          </div>
        )}

        {etapa === 1 && (
          <Cartao className="space-y-4">
            <h2 className="font-semibold">Atividade física / esporte</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Atividade / modalidade" value={dados.esporte.modalidade} onChange={(e) => esp('modalidade', e.target.value)} />
              <Campo rotulo="Início da prática" value={dados.esporte.inicio} onChange={(e) => esp('inicio', e.target.value)} />
              <Selecao rotulo="Status atual" value={dados.esporte.status} onChange={(e) => esp('status', e.target.value)} opcoes={['', 'Ativo', 'Afastado', 'Retornando', 'Sedentário']} />
              <Campo rotulo="Volume de treino semanal" value={dados.esporte.volume} onChange={(e) => esp('volume', e.target.value)} />
            </div>
            <AreaTexto rotulo="Observações" value={dados.esporte.obs} onChange={(e) => esp('obs', e.target.value)} />
          </Cartao>
        )}

        {etapa === 2 && (
          <div className="space-y-6">
            <Cartao>
              <AreaTexto rotulo="Inspeção e palpação" rows={6} value={dados.exameFisico} onChange={(e) => setDados({ ...dados, exameFisico: e.target.value })} />
            </Cartao>
            <Cartao>
              <h2 className="mb-4 font-semibold">Medidas</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <EntradaNumero rotulo="Peso" sufixo="kg" valor={dados.pesoKg} min={0} onChange={(v) => setDados({ ...dados, pesoKg: v })} />
                <EntradaNumero rotulo="Altura" sufixo="cm" valor={dados.alturaCm} min={0} onChange={(v) => setDados({ ...dados, alturaCm: v })} />
                <div className="col-span-2 self-end text-sm">
                  {valorImc ? (
                    <span>IMC <strong className="tabular-nums">{valorImc.toLocaleString('pt-BR')}</strong> · {classificacaoImc(valorImc)}</span>
                  ) : (
                    <span className="text-slate-400">IMC calculado com peso e altura.</span>
                  )}
                  {paciente.nascimento && <span className="block text-xs text-slate-500">Idade na avaliação: {idadeEm(paciente.nascimento, dados.data || hoje())} anos</span>}
                </div>
              </div>
            </Cartao>
          </div>
        )}

        {etapa === 3 && (
          <div className="space-y-6">
            {dados.testes.length === 0 && <Cartao className="text-sm text-slate-500">Nenhum teste adicionado. Use o botão abaixo para escolher na biblioteca.</Cartao>}
            {(Object.keys(ROTULO_CATEGORIA) as CategoriaTeste[]).map((cat) => {
              const daCategoria = dados.testes.map((t, i) => ({ t, i })).filter(({ t }) => t.categoria === cat)
              if (!daCategoria.length) return null
              return (
                <section key={cat}>
                  <h2 className="mb-2 text-sm font-semibold text-slate-700">{ROTULO_CATEGORIA[cat]}</h2>
                  <div className="space-y-3">
                    {daCategoria.map(({ t, i }) => (
                      <LinhaTeste
                        key={t.testeId}
                        teste={t}
                        onChange={(novo) => setDados((d) => ({ ...d, testes: d.testes.map((x, j) => (j === i ? novo : x)) }))}
                        onRemover={() => setDados((d) => ({ ...d, testes: d.testes.filter((_, j) => j !== i) }))}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
            <Botao variante="secundario" onClick={() => setSeletorAberto(true)}>
              <Plus className="size-4" aria-hidden /> Adicionar teste
            </Botao>
          </div>
        )}

        <div className="sticky bottom-20 z-[5] mt-8 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
          {erro && <div className="w-full"><Alerta>{erro}</Alerta></div>}
          {etapa > 0 && <Botao variante="secundario" onClick={() => setEtapa(etapa - 1)}>Anterior</Botao>}
          {etapa < ETAPAS.length - 1 && <Botao variante="secundario" onClick={() => setEtapa(etapa + 1)}>Próximo</Botao>}
          <Botao type="submit" className="ml-auto" carregando={salvando}>Salvar avaliação</Botao>
        </div>
      </form>

      <SeletorTeste
        aberto={seletorAberto}
        onFechar={() => setSeletorAberto(false)}
        jaAdicionados={adicionados}
        onEscolher={(def) => {
          setDados((d) => ({ ...d, testes: [...d.testes, resultadoVazio(def)] }))
          setSeletorAberto(false)
        }}
      />
    </>
  )
}

export function FormAvaliacao() {
  const { avaliacaoId } = useParams()
  const { paciente, avaliacoes, carregandoAvaliacoes } = usePaciente()

  if (carregandoAvaliacoes) return <Carregando />
  const existente = avaliacaoId ? avaliacoes.find((a) => a.id === avaliacaoId) : undefined
  if (avaliacaoId && !existente) return <Alerta>Avaliação não encontrada.</Alerta>

  let inicial: DadosAvaliacao
  if (existente) {
    const { id: _id, ...resto } = existente
    void _id
    inicial = resto
  } else {
    inicial = novaAvaliacao(hoje(), avaliacoes[0])
  }

  return (
    <div>
      <Link to={`/pacientes/${paciente.id}/avaliacoes`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden /> Avaliações
      </Link>
      <h2 className="mb-1 text-lg font-semibold">{existente ? `Avaliação de ${dataBR(existente.data)}` : inicial.tipo === 'reavaliacao' ? 'Nova reavaliação' : 'Nova avaliação'}</h2>
      {!existente && avaliacoes[0] && (
        <p className="mb-5 text-sm text-slate-500">
          Os dados e a lista de testes da avaliação de {dataBR(avaliacoes[0].data)} foram trazidos para comparar. Os resultados dos testes estão em branco.
        </p>
      )}
      <Formulario key={avaliacaoId ?? 'nova'} inicial={inicial} avaliacaoId={avaliacaoId} />
    </div>
  )
}
