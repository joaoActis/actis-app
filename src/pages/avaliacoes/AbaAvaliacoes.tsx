import { ChevronRight, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Carregando, Modal } from '../../components/form'
import { BotaoPdf } from '../../components/BotaoPdf'
import { Cartao } from '../../components/ui'
import { serieDoTeste, testesComHistorico } from '../../domain/avaliacao/calculos'
import type { Avaliacao } from '../../domain/avaliacao/tipos'
import { useT } from '../../i18n'
import { formatarData } from '../../lib/datas'
import { excluirAvaliacao } from '../../pacientes/servicoPacientes'
import { usePaciente } from '../pacientes/PerfilPaciente'
import { GraficoEvolucao } from './GraficoEvolucao'
import { nomeTeste } from './rotulos'

function Evolucao({ avaliacoes }: { avaliacoes: Avaliacao[] }) {
  const av = useT().avaliacao
  const testes = useMemo(() => testesComHistorico(avaliacoes), [avaliacoes])
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const atual = testes.find((x) => x.testeId === escolhido) ?? testes[0]
  const serie = useMemo(() => (atual ? serieDoTeste(avaliacoes, atual.testeId) : []), [avaliacoes, atual])

  if (!atual) {
    return <p className="text-sm text-slate-500">{av.semGraficos}</p>
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[14rem_1fr]">
      <div>
        <label htmlFor="teste-grafico" className="mb-1.5 block text-sm font-medium text-slate-700 lg:hidden">{av.teste}</label>
        <select
          id="teste-grafico"
          value={atual.testeId}
          onChange={(e) => setEscolhido(e.target.value)}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base lg:hidden"
        >
          {testes.map((x) => <option key={x.testeId} value={x.testeId}>{nomeTeste(x)}</option>)}
        </select>
        <ul className="hidden space-y-0.5 lg:block" aria-label={av.escolhaTeste}>
          {testes.map((x) => (
            <li key={x.testeId}>
              <button
                type="button"
                onClick={() => setEscolhido(x.testeId)}
                aria-current={x.testeId === atual.testeId}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm ${x.testeId === atual.testeId ? 'bg-brand-soft font-medium text-brand-strong' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {nomeTeste(x)}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <GraficoEvolucao teste={atual} serie={serie} />
    </div>
  )
}

export function AbaAvaliacoes() {
  const { clinica, membro } = useClinica()
  const { paciente, avaliacoes, carregandoAvaliacoes } = usePaciente()
  const t = useT()
  const av = t.avaliacao
  const [excluindo, setExcluindo] = useState<Avaliacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const pdf = (avaliacaoId?: string) => async () => {
    const { baixarRelatorioPaciente } = await import('../../pdf/relatorioPaciente')
    await baixarRelatorioPaciente({ clinica, paciente, avaliacoes, avaliacaoId, responsavel: membro.nome, registroResponsavel: membro.registro })
  }

  if (carregandoAvaliacoes) return <Carregando />

  if (avaliacoes.length === 0) {
    return (
      <Cartao className="py-10 text-center">
        <p className="text-sm text-slate-600">{t.pacientes.nenhumaAvaliacao}</p>
        <Link to={`/pacientes/${paciente.id}/avaliacoes/nova`} className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover">
          {av.primeiraAvaliacao}
        </Link>
      </Cartao>
    )
  }

  async function confirmarExclusao() {
    if (!excluindo) return
    setOcupado(true)
    try {
      await excluirAvaliacao(clinica.id, paciente.id, excluindo.id)
      setExcluindo(null)
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="space-y-6">
      <Cartao>
        <h2 className="mb-4 font-semibold">{av.evolucaoPorTeste}</h2>
        <Evolucao avaliacoes={avaliacoes} />
      </Cartao>

      <Cartao className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <h2 className="font-semibold">{av.historico}</h2>
          <BotaoPdf gerar={pdf()} rotulo={t.pdf.relatorioPdf} />
        </div>
        <ul className="mt-3 divide-y divide-slate-100">
          {avaliacoes.map((a) => (
            <li key={a.id} className="flex items-center gap-2 px-5 py-3">
              <Link to={`/pacientes/${paciente.id}/avaliacoes/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-brand-texto">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{formatarData(a.data)}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {a.tipo === 'inicial' ? t.pacientes.avaliacaoInicial : t.pacientes.reavaliacao} · {t.pacientes.nTestes(a.testes.length)}
                    {a.anamnese.queixaPrincipal && ` · ${a.anamnese.queixaPrincipal}`}
                  </span>
                </span>
                <ChevronRight className="size-4 text-slate-400" aria-hidden />
              </Link>
              <BotaoPdf icone gerar={pdf(a.id)} rotulo={t.pdf.pdfDaAvaliacao(formatarData(a.data))} />
              <button onClick={() => setExcluindo(a)} aria-label={av.excluirDe(formatarData(a.data))} className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </Cartao>

      <Modal aberto={!!excluindo} onFechar={() => setExcluindo(null)} titulo={av.excluirTitulo} largura="max-w-md">
        <p className="text-sm text-slate-700">{excluindo && av.excluirTexto(formatarData(excluindo.data))}</p>
        {erro && <div className="mt-3"><Alerta>{erro}</Alerta></div>}
        <div className="mt-5 flex justify-end gap-2">
          <Botao variante="secundario" onClick={() => setExcluindo(null)}>{t.comum.acoes.cancelar}</Botao>
          <Botao className="bg-red-600 hover:bg-red-700" onClick={confirmarExclusao} carregando={ocupado}>{t.comum.acoes.excluir}</Botao>
        </div>
      </Modal>
    </div>
  )
}
