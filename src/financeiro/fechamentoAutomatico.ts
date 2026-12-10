import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { useEffect } from 'react'
import { caminhoSessoes } from '../agenda/servicoAgenda'
import { useClinica } from '../clinica/ClinicaProvider'
import type { SessaoAgenda } from '../domain/agenda/tipos'
import { dataDeFechamento, mesAnterior, proximoMes } from '../domain/financeiro/fechamento'
import { gerarRelatorioMensal } from '../domain/financeiro/relatorioMensal'
import { db } from '../lib/firebase'
import { hoje } from '../lib/datas'
import { paraPacote, paraPagamento, paraPagamentoComissao, paraSessao } from './hooks'
import {
  caminhoDespesas,
  caminhoDespesasFixas,
  caminhoFechamentos,
  caminhoPacotes,
  caminhoPagamentos,
  caminhoPagamentosComissao,
  fecharMes,
  type DespesaDoc,
  type DespesaFixaDoc,
  type PacoteDoc,
  type PagamentoComissaoDoc,
  type PagamentoDoc,
} from './servicoFinanceiro'

/** Lê do banco tudo o que o relatório de um mês precisa e gera o relatório. */
export async function calcularRelatorio(cid: string, mes: string) {
  const ini = `${mes}-01`
  const fim = `${proximoMes(mes)}-01`
  const [pacotes, pagamentos, fixas, despesas, sessoes, comissoesPagas, consumidas] = await Promise.all([
    getDocs(collection(db, caminhoPacotes(cid))),
    getDocs(collection(db, caminhoPagamentos(cid))),
    getDocs(collection(db, caminhoDespesasFixas(cid))),
    getDocs(query(collection(db, caminhoDespesas(cid)), where('data', '>=', ini), where('data', '<', fim))),
    getDocs(query(collection(db, caminhoSessoes(cid)), where('inicio', '>=', ini), where('inicio', '<', fim))),
    getDocs(query(collection(db, caminhoPagamentosComissao(cid)), where('data', '>=', ini), where('data', '<', fim))),
    getDocs(query(collection(db, caminhoSessoes(cid)), where('status', 'in', ['realizada', 'falta_cobrada']))),
  ])
  const ler = <T,>(s: typeof pacotes) => s.docs.map((d) => ({ id: d.id, ...d.data() }) as T)
  return gerarRelatorioMensal(mes, {
    pacotes: ler<PacoteDoc>(pacotes).map(paraPacote),
    pagamentos: ler<PagamentoDoc>(pagamentos).map(paraPagamento),
    despesas: ler<DespesaDoc>(despesas),
    despesasFixas: ler<DespesaFixaDoc>(fixas),
    sessoes: ler<SessaoAgenda>(sessoes).map(paraSessao),
    pagamentosComissao: ler<PagamentoComissaoDoc>(comissoesPagas).map(paraPagamentoComissao),
    sessoesConsumidas: ler<SessaoAgenda>(consumidas).map(paraSessao),
  })
}

let verificado = false

/**
 * Fechamento automático: ao abrir o app no dia de fechamento ou depois, a dona/o dono
 * consolida e trava o mês anterior, se ainda estiver aberto. (No servidor isso será uma rotina diária.)
 */
export function useFechamentoAutomatico() {
  const { clinica, membro } = useClinica()
  useEffect(() => {
    if (verificado || membro.papel !== 'dono') return
    verificado = true
    const dia = hoje()
    const mes = mesAnterior(dia.slice(0, 7))
    if (dia < dataDeFechamento(mes, clinica.diaFechamento)) return
    ;(async () => {
      try {
        const existe = await getDoc(doc(db, caminhoFechamentos(clinica.id), mes))
        if (existe.exists()) return
        await fecharMes(clinica.id, membro.uid, await calcularRelatorio(clinica.id, mes), true)
      } catch (e) {
        console.error('Fechamento automático falhou', e)
        verificado = false
      }
    })()
  }, [clinica.id, clinica.diaFechamento, membro.papel, membro.uid])
}
