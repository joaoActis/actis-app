import { Link } from 'react-router-dom'
import { Cartao, EmConstrucao, TituloPagina } from '../components/ui'

export function Inicio() {
  return (
    <>
      <TituloPagina titulo="Início" descricao="Resumo do dia da clínica." />
      <div className="grid gap-4 md:grid-cols-2">
        <EmConstrucao fase="Fase 3" itens={['Sessões de hoje e próximos atendimentos', 'Pacotes acabando', 'Pacientes sem evolução registrada']} />
        <Cartao>
          <div className="text-sm font-medium text-slate-700">Já disponível para conferir</div>
          <p className="mt-2 text-sm text-slate-600">As regras financeiras (pacotes, faltas cobradas, comissões e fechamento) já funcionam numa simulação.</p>
          <Link to="/financeiro" className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong">
            Ver simulação financeira
          </Link>
        </Cartao>
      </div>
    </>
  )
}

export function Agenda() {
  return (
    <>
      <TituloPagina titulo="Agenda" descricao="Atendimentos e evoluções em visão de dia, semana e mês." />
      <EmConstrucao fase="Fase 3" itens={['Visão semanal e mensal (estilo Google Agenda)', 'Sessões geradas a partir do pacote (ex.: 3x por semana)', 'Status: realizada, falta cobrada, falta não cobrada, remarcada', 'Clicar na sessão abre a evolução do dia']} />
    </>
  )
}

export function Pacientes() {
  return (
    <>
      <TituloPagina titulo="Pacientes" />
      <EmConstrucao fase="Fase 2" itens={['Lista e busca de pacientes', 'Perfil com abas: Avaliações · Planejamento · Prescrição/Evoluções · Dor e Carga · Financeiro', 'Gráficos de evolução por data, comparando lado direito e esquerdo']} />
    </>
  )
}

export function Relatorios() {
  return (
    <>
      <TituloPagina titulo="Relatórios" />
      <EmConstrucao fase="Fases 4 e 5" itens={['Fechamentos mensais consolidados', 'Relatório de avaliação e evolução em PDF com a logo da clínica', 'Relatório financeiro mensal']} />
    </>
  )
}

export function Configuracoes() {
  return (
    <>
      <TituloPagina titulo="Ajustes" />
      <EmConstrucao fase="Fase 1" itens={['Dados da clínica, logo e cor', 'Equipe: convidar fisios e definir comissão', 'Dia de fechamento financeiro', 'Relatórios (no celular, ficam acessíveis por aqui)']} />
    </>
  )
}
