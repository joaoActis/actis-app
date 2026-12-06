import { ChevronRight, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { mensagemDeErro } from '../../auth/autenticacao'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Carregando, Modal } from '../../components/form'
import { Cartao } from '../../components/ui'
import { serieDoTeste, testesComHistorico } from '../../domain/avaliacao/calculos'
import type { Avaliacao } from '../../domain/avaliacao/tipos'
import { dataBR } from '../../lib/datas'
import { excluirAvaliacao } from '../../pacientes/servicoPacientes'
import { usePaciente } from '../pacientes/PerfilPaciente'
import { GraficoEvolucao } from './GraficoEvolucao'

function Evolucao({ avaliacoes }: { avaliacoes: Avaliacao[] }) {
  const testes = useMemo(() => testesComHistorico(avaliacoes), [avaliacoes])
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const atual = testes.find((t) => t.testeId === escolhido) ?? testes[0]
  const serie = useMemo(() => (atual ? serieDoTeste(avaliacoes, atual.testeId) : []), [avaliacoes, atual])

  if (!atual) {
    return <p className="text-sm text-slate-500">Os gráficos aparecem quando houver testes com resultados numéricos (graus, centímetros, tempo…).</p>
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[14rem_1fr]">
      <div>
        <label htmlFor="teste-grafico" className="mb-1.5 block text-sm font-medium text-slate-700 lg:hidden">Teste</label>
        <select
          id="teste-grafico"
          value={atual.testeId}
          onChange={(e) => setEscolhido(e.target.value)}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base lg:hidden"
        >
          {testes.map((t) => <option key={t.testeId} value={t.testeId}>{t.nome}</option>)}
        </select>
        <ul className="hidden space-y-0.5 lg:block" aria-label="Escolha o teste">
          {testes.map((t) => (
            <li key={t.testeId}>
              <button
                type="button"
                onClick={() => setEscolhido(t.testeId)}
                aria-current={t.testeId === atual.testeId}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm ${t.testeId === atual.testeId ? 'bg-brand-soft font-medium text-brand-strong' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {t.nome}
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
  const { clinica } = useClinica()
  const { paciente, avaliacoes, carregandoAvaliacoes } = usePaciente()
  const [excluindo, setExcluindo] = useState<Avaliacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  if (carregandoAvaliacoes) return <Carregando />

  if (avaliacoes.length === 0) {
    return (
      <Cartao className="py-10 text-center">
        <p className="text-sm text-slate-600">Nenhuma avaliação registrada.</p>
        <Link to={`/pacientes/${paciente.id}/avaliacoes/nova`} className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong">
          Fazer a primeira avaliação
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
        <h2 className="mb-4 font-semibold">Evolução por teste</h2>
        <Evolucao avaliacoes={avaliacoes} />
      </Cartao>

      <Cartao className="p-0">
        <h2 className="px-5 pt-5 font-semibold">Histórico de avaliações</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {avaliacoes.map((a) => (
            <li key={a.id} className="flex items-center gap-2 px-5 py-3">
              <Link to={`/pacientes/${paciente.id}/avaliacoes/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-brand">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{dataBR(a.data)}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {a.tipo === 'inicial' ? 'Avaliação inicial' : 'Reavaliação'} · {a.testes.length} testes
                    {a.anamnese.queixaPrincipal && ` · ${a.anamnese.queixaPrincipal}`}
                  </span>
                </span>
                <ChevronRight className="size-4 text-slate-400" aria-hidden />
              </Link>
              <button onClick={() => setExcluindo(a)} aria-label={`Excluir avaliação de ${dataBR(a.data)}`} className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      </Cartao>

      <Modal aberto={!!excluindo} onFechar={() => setExcluindo(null)} titulo="Excluir avaliação" largura="max-w-md">
        <p className="text-sm text-slate-700">
          Excluir a avaliação de <strong>{excluindo && dataBR(excluindo.data)}</strong>? Os resultados dos testes dessa data saem dos gráficos. Essa ação não pode ser desfeita.
        </p>
        {erro && <div className="mt-3"><Alerta>{erro}</Alerta></div>}
        <div className="mt-5 flex justify-end gap-2">
          <Botao variante="secundario" onClick={() => setExcluindo(null)}>Cancelar</Botao>
          <Botao className="bg-red-600 hover:bg-red-700" onClick={confirmarExclusao} carregando={ocupado}>Excluir</Botao>
        </div>
      </Modal>
    </div>
  )
}
