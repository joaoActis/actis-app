import { Campo } from '../components/form'
import { SeletorCor } from './SeletorCor'
import type { DadosClinicaEditaveis } from './tipos'
import type { ErrosClinica } from './validacao'

export function CamposClinica({
  dados,
  erros,
  onChange,
  mostrarCor = false,
}: {
  dados: DadosClinicaEditaveis
  erros: ErrosClinica
  onChange: (d: DadosClinicaEditaveis) => void
  /** Cor própria só no plano Personalizado. */
  mostrarCor?: boolean
}) {
  return (
    <div className="space-y-5">
      <Campo
        rotulo="Nome da clínica ou do seu consultório"
        value={dados.nome}
        onChange={(e) => onChange({ ...dados, nome: e.target.value })}
        erro={erros.nome}
        ajuda="Aparece no topo do sistema e nos relatórios. Se atende sozinho, pode usar seu nome."
        maxLength={120}
      />
      {mostrarCor && <SeletorCor valor={dados.corDestaque} onChange={(corDestaque) => onChange({ ...dados, corDestaque })} />}
      <Campo
        rotulo="Dia do fechamento financeiro"
        type="number"
        inputMode="numeric"
        min={1}
        max={31}
        value={Number.isNaN(dados.diaFechamento) ? '' : dados.diaFechamento}
        onChange={(e) => onChange({ ...dados, diaFechamento: e.target.valueAsNumber })}
        erro={erros.diaFechamento}
        ajuda="Nesse dia, o mês anterior é consolidado e travado. Ex.: dia 2 → novembro fecha em 2 de dezembro."
        className="max-w-60"
      />
    </div>
  )
}
