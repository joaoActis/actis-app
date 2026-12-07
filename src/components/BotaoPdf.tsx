import clsx from 'clsx'
import { FileDown, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useT } from '../i18n'
import { Botao } from './form'

/**
 * Botão que gera e baixa um PDF. `gerar` deve importar o módulo de PDF sob demanda
 * (import dinâmico), para a biblioteca só ser carregada quando alguém pedir um relatório.
 */
export function BotaoPdf({ gerar, rotulo, icone, className }: { gerar: () => Promise<void>; rotulo?: string; icone?: boolean; className?: string }) {
  const p = useT().pdf
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState(false)

  async function clicar() {
    setGerando(true)
    setErro(false)
    try {
      await gerar()
    } catch (e) {
      console.error(e)
      setErro(true)
    } finally {
      setGerando(false)
    }
  }

  if (icone) {
    return (
      <button
        type="button"
        onClick={clicar}
        disabled={gerando}
        aria-label={gerando ? p.gerando : (rotulo ?? p.baixarPdf)}
        title={erro ? p.erroGerar : (rotulo ?? p.baixarPdf)}
        className={clsx('rounded-md p-2 hover:bg-slate-100 disabled:opacity-60', erro ? 'text-red-600' : 'text-slate-400 hover:text-slate-700', className)}
      >
        {gerando ? <LoaderCircle className="size-4 animate-spin" /> : <FileDown className="size-4" />}
      </button>
    )
  }

  return (
    <span className={clsx('inline-flex flex-col items-start gap-1', className)}>
      <Botao variante="secundario" onClick={clicar} carregando={gerando} className="px-3 py-1.5">
        {!gerando && <FileDown className="size-4" aria-hidden />} {gerando ? p.gerando : (rotulo ?? p.baixarPdf)}
      </Botao>
      {erro && <span role="alert" className="text-xs text-red-700">{p.erroGerar}</span>}
    </span>
  )
}
