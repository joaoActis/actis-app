import { EmConstrucao, TituloPagina } from '../components/ui'

export function Relatorios() {
  return (
    <>
      <TituloPagina titulo="Relatórios" />
      <EmConstrucao fase="Fases 4 e 5" itens={['Fechamentos mensais consolidados', 'Relatório de avaliação e evolução em PDF com a logo da clínica', 'Relatório financeiro mensal']} />
    </>
  )
}
