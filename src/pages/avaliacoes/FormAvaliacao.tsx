import clsx from 'clsx'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useBiblioteca } from '../../biblioteca/servicoBiblioteca'
import { useUsuario } from '../../auth/AuthProvider'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, AreaTexto, Botao, Campo, Carregando, EntradaNumero, Selecao } from '../../components/form'
import { Cartao } from '../../components/ui'
import { classificacaoImc, idadeEm, imc } from '../../domain/avaliacao/calculos'
import { referenciasDo } from '../../domain/avaliacao/biblioteca'
import { EXAME_VAZIO, novaAvaliacao, resultadoVazio } from '../../domain/avaliacao/modelos'
import type { Anamnese, DadosAvaliacao, Esporte, ExameComplementar } from '../../domain/avaliacao/tipos'
import { useT } from '../../i18n'
import { formatarData, hoje } from '../../lib/datas'
import { salvarAvaliacao } from '../../pacientes/servicoPacientes'
import { usePaciente } from '../pacientes/PerfilPaciente'
import { LinhaTeste } from './LinhaTeste'
import { CATEGORIAS, formatarNumero, nomeValor } from './rotulos'
import { SeletorTeste } from './SeletorTeste'

// Valores gravados no banco (em português); o texto exibido vem do dicionário.
const NIVEIS = ['Baixo', 'Médio', 'Alto', 'Muito alto']
const HABITOS = ['Não', 'Bebida alcoólica', 'Fuma', 'Ambos']
const ACORDA = ['Não', 'Às vezes', 'Com frequência']
const STATUS_ESPORTE = ['Ativo', 'Afastado', 'Retornando', 'Sedentário']
// Etapas: 0 anamnese, 1 esporte, 2 exame físico, 3–6 testes (uma por categoria), 7 exames, 8 diagnóstico.
const PRIMEIRA_ETAPA_TESTES = 3
const ETAPA_EXAMES = 7
const ETAPA_DIAGNOSTICO = 8
const opcoes = (lista: string[]) => [{ valor: '', rotulo: '' }, ...lista.map((v) => ({ valor: v, rotulo: nomeValor(v) }))]

function Formulario({ inicial, avaliacaoId }: { inicial: DadosAvaliacao; avaliacaoId?: string }) {
  const { clinica } = useClinica()
  const usuario = useUsuario()
  const { paciente } = usePaciente()
  const navegar = useNavigate()
  const t = useT()
  const av = t.avaliacao
  const [dados, setDados] = useState(inicial)
  const [etapa, setEtapa] = useState(0)
  const [seletorAberto, setSeletorAberto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const an = (campo: keyof Anamnese, valor: Anamnese[keyof Anamnese]) => setDados((d) => ({ ...d, anamnese: { ...d.anamnese, [campo]: valor } }))
  const esp = (campo: keyof Esporte, valor: string) => setDados((d) => ({ ...d, esporte: { ...d.esporte, [campo]: valor } }))
  const valorImc = imc(dados.pesoKg, dados.alturaCm)
  const adicionados = useMemo(() => new Set(dados.testes.map((x) => x.testeId)), [dados.testes])
  const ultimaEtapa = av.etapas.length - 1
  const { testes: biblioteca } = useBiblioteca(clinica.id)
  const categoriaEtapa = etapa >= PRIMEIRA_ETAPA_TESTES && etapa < ETAPA_EXAMES ? CATEGORIAS[etapa - PRIMEIRA_ETAPA_TESTES] : null
  const testesDaEtapa = dados.testes.map((x, i) => ({ x, i })).filter(({ x }) => x.categoria === categoriaEtapa)
  const exames = dados.examesComplementares ?? []
  const exame = (i: number, parcial: Partial<ExameComplementar>) =>
    setDados((d) => ({ ...d, examesComplementares: (d.examesComplementares ?? []).map((x, j) => (j === i ? { ...x, ...parcial } : x)) }))
  function contagemEtapa(i: number): number {
    if (i >= PRIMEIRA_ETAPA_TESTES && i < ETAPA_EXAMES) return dados.testes.filter((x) => x.categoria === CATEGORIAS[i - PRIMEIRA_ETAPA_TESTES]).length
    if (i === ETAPA_EXAMES) return exames.length
    return 0
  }

  async function salvar(ev?: FormEvent) {
    ev?.preventDefault()
    if (!dados.data || dados.data > hoje()) return setErro(av.dataInvalida)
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
          <Campo rotulo={av.dataAvaliacao} type="date" value={dados.data} max={hoje()} onChange={(e) => setDados({ ...dados, data: e.target.value })} className="w-48" />
          <Selecao
            rotulo={av.tipo}
            className="w-48"
            value={dados.tipo}
            onChange={(e) => setDados({ ...dados, tipo: e.target.value as DadosAvaliacao['tipo'] })}
            opcoes={[{ valor: 'inicial', rotulo: t.pacientes.avaliacaoInicial }, { valor: 'reavaliacao', rotulo: t.pacientes.reavaliacao }]}
          />
        </div>

        <div className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex min-w-max gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
            {av.etapas.map((nome, i) => (
              <button
                key={nome}
                type="button"
                role="tab"
                aria-selected={etapa === i}
                onClick={() => setEtapa(i)}
                className={clsx('rounded-md px-3 py-1.5 text-sm font-medium', etapa === i ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}
              >
                {i + 1}. {nome}
                {contagemEtapa(i) > 0 && <span className="ml-1.5 text-xs text-slate-500">({contagemEtapa(i)})</span>}
              </button>
            ))}
          </div>
        </div>

        {etapa === 0 && (
          <div className="space-y-6">
            <Cartao className="space-y-4">
              <h2 className="text-lg font-semibold">{av.queixas}</h2>
              <AreaTexto destaque rotulo={av.queixaPrincipal} value={dados.anamnese.queixaPrincipal} onChange={(e) => an('queixaPrincipal', e.target.value)} />
              <AreaTexto destaque rotulo={av.queixasSecundarias} value={dados.anamnese.queixasSecundarias} onChange={(e) => an('queixasSecundarias', e.target.value)} />
              <AreaTexto destaque rotulo={av.historicoQueixa} rows={4} value={dados.anamnese.historicoQueixa} onChange={(e) => an('historicoQueixa', e.target.value)} />
              <AreaTexto destaque rotulo={av.historicoLesoes} value={dados.anamnese.historicoLesoes} onChange={(e) => an('historicoLesoes', e.target.value)} />
            </Cartao>
            <Cartao className="space-y-4">
              <h2 className="text-lg font-semibold">{av.fatores}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo rotulo={av.medicamentos} value={dados.anamnese.medicamentos} onChange={(e) => an('medicamentos', e.target.value)} />
                <Campo rotulo={av.comorbidades} value={dados.anamnese.comorbidades} onChange={(e) => an('comorbidades', e.target.value)} />
                <Campo rotulo={av.alimentacao} value={dados.anamnese.alimentacao} onChange={(e) => an('alimentacao', e.target.value)} />
                <Selecao rotulo={av.habitos} value={dados.anamnese.habitos} onChange={(e) => an('habitos', e.target.value)} opcoes={opcoes(HABITOS)} />
                <Selecao rotulo={av.estresse} value={dados.anamnese.estresse} onChange={(e) => an('estresse', e.target.value)} opcoes={opcoes(NIVEIS)} />
                <Selecao rotulo={av.ansiedade} value={dados.anamnese.ansiedade} onChange={(e) => an('ansiedade', e.target.value)} opcoes={opcoes(NIVEIS)} />
                <EntradaNumero rotulo={av.sonoQualidade} min={0} max={10} valor={dados.anamnese.sonoQualidade} onChange={(v) => an('sonoQualidade', v)} />
                <Campo rotulo={av.sonoHoras} value={dados.anamnese.sonoHoras} onChange={(e) => an('sonoHoras', e.target.value)} />
                <Selecao rotulo={av.sonoAcorda} value={dados.anamnese.sonoAcorda} onChange={(e) => an('sonoAcorda', e.target.value)} opcoes={opcoes(ACORDA)} />
              </div>
            </Cartao>
            <Cartao>
              <AreaTexto destaque rotulo={av.expectativas} value={dados.anamnese.expectativas} onChange={(e) => an('expectativas', e.target.value)} />
            </Cartao>
          </div>
        )}

        {etapa === 1 && (
          <Cartao className="space-y-4">
            <h2 className="text-lg font-semibold">{av.atividade}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo={av.modalidade} value={dados.esporte.modalidade} onChange={(e) => esp('modalidade', e.target.value)} />
              <Campo rotulo={av.inicioPratica} value={dados.esporte.inicio} onChange={(e) => esp('inicio', e.target.value)} />
              <Selecao rotulo={av.statusAtual} value={dados.esporte.status} onChange={(e) => esp('status', e.target.value)} opcoes={opcoes(STATUS_ESPORTE)} />
              <Campo rotulo={av.volume} value={dados.esporte.volume} onChange={(e) => esp('volume', e.target.value)} />
            </div>
            <AreaTexto destaque rotulo={av.observacoes} value={dados.esporte.obs} onChange={(e) => esp('obs', e.target.value)} />
          </Cartao>
        )}

        {etapa === 2 && (
          <div className="space-y-6">
            <Cartao>
              <AreaTexto destaque rotulo={av.inspecao} rows={6} value={dados.exameFisico} onChange={(e) => setDados({ ...dados, exameFisico: e.target.value })} />
            </Cartao>
            <Cartao>
              <h2 className="mb-4 font-semibold">{av.medidas}</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <EntradaNumero rotulo={av.peso} sufixo="kg" valor={dados.pesoKg} min={0} onChange={(v) => setDados({ ...dados, pesoKg: v })} />
                <EntradaNumero rotulo={av.altura} sufixo="cm" valor={dados.alturaCm} min={0} onChange={(v) => setDados({ ...dados, alturaCm: v })} />
                <div className="col-span-2 self-end text-sm">
                  {valorImc ? (
                    <span>{av.imc} <strong className="tabular-nums">{formatarNumero(valorImc)}</strong> · {classificacaoImc(valorImc)}</span>
                  ) : (
                    <span className="text-slate-400">{av.imcAjuda}</span>
                  )}
                  {paciente.nascimento && <span className="block text-xs text-slate-500">{av.idadeAvaliacao(idadeEm(paciente.nascimento, dados.data || hoje()))}</span>}
                </div>
              </div>
            </Cartao>
          </div>
        )}

        {categoriaEtapa && (
          <div className="space-y-3">
            {testesDaEtapa.length === 0 && <Cartao className="text-sm text-slate-500">{av.nenhumTeste}</Cartao>}
            {testesDaEtapa.map(({ x, i }) => (
              <LinhaTeste
                key={x.testeId}
                teste={x}
                referencias={referenciasDo(x, biblioteca)}
                onChange={(novo) => setDados((d) => ({ ...d, testes: d.testes.map((y, j) => (j === i ? novo : y)) }))}
                onRemover={() => setDados((d) => ({ ...d, testes: d.testes.filter((_, j) => j !== i) }))}
              />
            ))}
            <Botao variante="secundario" onClick={() => setSeletorAberto(true)}>
              <Plus className="size-4" aria-hidden /> {av.adicionarTeste}
            </Botao>
          </div>
        )}

        {etapa === ETAPA_EXAMES && (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">{av.examesAjuda}</p>
            {exames.length === 0 && <Cartao className="text-sm text-slate-500">{av.nenhumExame}</Cartao>}
            {exames.map((x, i) => (
              <Cartao key={i} className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="grid flex-1 gap-4 sm:grid-cols-[1fr_11rem]">
                    <Campo rotulo={av.exame} value={x.tipo} placeholder={av.exameTipoPh} maxLength={200} onChange={(e) => exame(i, { tipo: e.target.value })} />
                    <Campo rotulo={av.dataExame} type="date" value={x.data} max={hoje()} onChange={(e) => exame(i, { data: e.target.value })} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDados((d) => ({ ...d, examesComplementares: (d.examesComplementares ?? []).filter((_, j) => j !== i) }))}
                    aria-label={av.removerExame}
                    title={av.removerExame}
                    className="mt-7 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <AreaTexto rotulo={av.resultadoLaudo} rows={4} maxLength={5000} value={x.resultado} onChange={(e) => exame(i, { resultado: e.target.value })} />
              </Cartao>
            ))}
            <Botao variante="secundario" onClick={() => setDados((d) => ({ ...d, examesComplementares: [...(d.examesComplementares ?? []), { ...EXAME_VAZIO }] }))}>
              <Plus className="size-4" aria-hidden /> {av.adicionarExame}
            </Botao>
          </div>
        )}

        {etapa === ETAPA_DIAGNOSTICO && (
          <Cartao className="space-y-4">
            <p className="text-sm text-slate-500">{av.diagnosticoAjuda}</p>
            <AreaTexto destaque rotulo={av.diagnostico} rows={5} maxLength={20000} value={dados.diagnostico ?? ''} onChange={(e) => setDados({ ...dados, diagnostico: e.target.value })} />
            <AreaTexto destaque rotulo={av.sugestoes} rows={5} maxLength={20000} value={dados.sugestoes ?? ''} onChange={(e) => setDados({ ...dados, sugestoes: e.target.value })} />
          </Cartao>
        )}

        <div className="sticky bottom-2 z-[5] mt-8 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
          {erro && <div className="w-full"><Alerta>{erro}</Alerta></div>}
          {etapa > 0 && <Botao variante="secundario" onClick={() => setEtapa(etapa - 1)}>{av.anterior}</Botao>}
          {etapa < ultimaEtapa && <Botao variante="secundario" onClick={() => setEtapa(etapa + 1)}>{av.proximo}</Botao>}
          <Botao type="submit" className="ml-auto" carregando={salvando}>{av.salvarAvaliacao}</Botao>
        </div>
      </form>

      <SeletorTeste
        aberto={seletorAberto && !!categoriaEtapa}
        categoria={categoriaEtapa ?? 'ortopedico'}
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
  const t = useT()
  const av = t.avaliacao

  if (carregandoAvaliacoes) return <Carregando />
  const existente = avaliacaoId ? avaliacoes.find((a) => a.id === avaliacaoId) : undefined
  if (avaliacaoId && !existente) return <Alerta>{av.naoEncontrada}</Alerta>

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
        <ArrowLeft className="size-4" aria-hidden /> {av.avaliacoes}
      </Link>
      <h2 className="mb-1 text-lg font-semibold">
        {existente ? av.avaliacaoDe(formatarData(existente.data)) : inicial.tipo === 'reavaliacao' ? t.pacientes.novaReavaliacao : t.pacientes.novaAvaliacao}
      </h2>
      {!existente && avaliacoes[0] && <p className="mb-5 text-sm text-slate-500">{av.trazidos(formatarData(avaliacoes[0].data))}</p>}
      <Formulario key={avaliacaoId ?? 'nova'} inicial={inicial} avaliacaoId={avaliacaoId} />
    </div>
  )
}
