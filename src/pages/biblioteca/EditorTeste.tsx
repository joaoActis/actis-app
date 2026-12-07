import { Archive, ArchiveRestore } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { mensagemDeErro } from '../../auth/autenticacao'
import { arquivarTeste, atualizarTestePersonalizado, criarTestePersonalizado, salvarAjustePadrao } from '../../biblioteca/servicoBiblioteca'
import { useClinica } from '../../clinica/ClinicaProvider'
import { Alerta, Botao, Campo, Selecao } from '../../components/form'
import type { CategoriaTeste, DefinicaoTeste, TipoResultado } from '../../domain/avaliacao/tipos'
import { useT } from '../../i18n'
import { CATEGORIAS, nomeCategoria, nomeTeste } from '../avaliacoes/rotulos'

const TIPOS: TipoResultado[] = ['bilateral', 'qualitativo', 'unico']

/**
 * Cadastro/edição de um teste da biblioteca.
 * - sem `teste`: cria um teste personalizado;
 * - teste personalizado: edita tudo e pode arquivar;
 * - teste padrão: só valor de referência e faixa de risco.
 */
export function EditorTeste({
  teste,
  categoriaInicial = 'funcional',
  rotuloSalvar,
  onSalvo,
}: {
  teste?: DefinicaoTeste
  categoriaInicial?: CategoriaTeste
  rotuloSalvar?: string
  onSalvo: (t: DefinicaoTeste) => void
}) {
  const { clinica } = useClinica()
  const av = useT().avaliacao
  const padrao = !!teste && !teste.personalizado
  const [nome, setNome] = useState(teste?.nome ?? '')
  const [categoria, setCategoria] = useState<CategoriaTeste>(teste?.categoria ?? categoriaInicial)
  const [tipo, setTipo] = useState<TipoResultado>(teste?.tipo ?? 'bilateral')
  const [unidade, setUnidade] = useState(teste?.unidade ?? '')
  const [melhor, setMelhor] = useState<'maior' | 'menor'>(teste?.melhor ?? 'maior')
  const [referencia, setReferencia] = useState(teste?.referencia ?? '')
  const [faixaRisco, setFaixaRisco] = useState(teste?.faixaRisco ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    ev.stopPropagation() // o editor pode estar dentro do formulário da avaliação
    if (!padrao) {
      if (nome.trim().length < 2) return setErro(av.informeNomeTeste)
      if (tipo !== 'qualitativo' && !unidade.trim()) return setErro(av.informeUnidade)
    }
    setSalvando(true)
    setErro(null)
    try {
      if (padrao && teste) {
        await salvarAjustePadrao(clinica.id, teste.id, { referencia, faixaRisco })
        onSalvo({ ...teste, referencia: referencia.trim(), faixaRisco: faixaRisco.trim() })
        return
      }
      const dados = { nome, categoria, regiao: 'Personalizados', tipo, unidade, melhor, referencia, faixaRisco }
      if (teste) {
        await atualizarTestePersonalizado(clinica.id, teste.id, dados)
        onSalvo({ ...teste, ...dados, nome: nome.trim() })
      } else {
        onSalvo(await criarTestePersonalizado(clinica.id, dados))
      }
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  async function alternarArquivo() {
    if (!teste) return
    setSalvando(true)
    try {
      await arquivarTeste(clinica.id, teste.id, !teste.arquivado)
      onSalvo({ ...teste, arquivado: !teste.arquivado })
    } catch (e) {
      setErro(mensagemDeErro(e))
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4" noValidate>
      {padrao && teste ? (
        <div>
          <div className="font-medium">{nomeTeste(teste)}</div>
          <p className="mt-1 text-xs text-slate-500">{av.padraoAviso}</p>
        </div>
      ) : (
        <>
          <Campo rotulo={av.nomeTeste} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Selecao rotulo={av.categoria} value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaTeste)} opcoes={CATEGORIAS.map((c) => ({ valor: c, rotulo: nomeCategoria(c) }))} />
            <Selecao rotulo={av.tipoResultado} value={tipo} onChange={(e) => setTipo(e.target.value as TipoResultado)} opcoes={TIPOS.map((x) => ({ valor: x, rotulo: av.tipos[x] }))} />
            {tipo !== 'qualitativo' && (
              <>
                <Campo rotulo={av.unidade} value={unidade} onChange={(e) => setUnidade(e.target.value)} placeholder="°, cm, s, reps, kg…" maxLength={12} />
                <Selecao rotulo={av.melhorResultado} value={melhor} onChange={(e) => setMelhor(e.target.value as 'maior' | 'menor')} opcoes={[{ valor: 'maior', rotulo: av.maiorMelhor }, { valor: 'menor', rotulo: av.menorMelhor }]} />
              </>
            )}
          </div>
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo={av.referencia} value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder={av.referenciaPh} maxLength={300} />
        <Campo rotulo={av.faixaRisco} value={faixaRisco} onChange={(e) => setFaixaRisco(e.target.value)} placeholder={av.faixaRiscoPh} maxLength={300} />
      </div>
      <p className="-mt-2 text-xs text-slate-500">{av.refAjuda}</p>

      {erro && <Alerta>{erro}</Alerta>}
      <div className="flex flex-wrap items-center gap-2">
        <Botao type="submit" carregando={salvando}>{rotuloSalvar ?? av.salvarTeste}</Botao>
        {teste?.personalizado && (
          <Botao variante="secundario" onClick={alternarArquivo} disabled={salvando}>
            {teste.arquivado ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
            {teste.arquivado ? av.restaurar : av.arquivar}
          </Botao>
        )}
      </div>
      {teste?.personalizado && !teste.arquivado && <p className="text-xs text-slate-500">{av.arquivarAviso}</p>}
    </form>
  )
}
