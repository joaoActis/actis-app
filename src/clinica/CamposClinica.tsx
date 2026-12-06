import { Campo } from '../components/form'
import { useT } from '../i18n'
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
  const a = useT().acesso
  return (
    <div className="space-y-5">
      <Campo
        rotulo={a.nomeClinica}
        value={dados.nome}
        onChange={(e) => onChange({ ...dados, nome: e.target.value })}
        erro={erros.nome}
        ajuda={a.nomeClinicaAjuda}
        maxLength={120}
      />
      {mostrarCor && <SeletorCor valor={dados.corDestaque} onChange={(corDestaque) => onChange({ ...dados, corDestaque })} />}
      <Campo
        rotulo={a.diaFechamento}
        type="number"
        inputMode="numeric"
        min={1}
        max={31}
        value={Number.isNaN(dados.diaFechamento) ? '' : dados.diaFechamento}
        onChange={(e) => onChange({ ...dados, diaFechamento: e.target.valueAsNumber })}
        erro={erros.diaFechamento}
        ajuda={a.diaFechamentoAjuda}
        className="max-w-60"
      />
    </div>
  )
}
