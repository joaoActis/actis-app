import { AlertTriangle } from 'lucide-react'
import { CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { ehComparativo, foraDaFaixa, LIMITE_ASSIMETRIA_PCT, type PontoEvolucao } from '../../domain/avaliacao/calculos'
import type { ResultadoTeste } from '../../domain/avaliacao/tipos'
import { t as textos, useT } from '../../i18n'
import { formatarData, dataCurta } from '../../lib/datas'
import { formatarNumero, nomeTeste, nomeUnidade, rotulosDosValores } from './rotulos'

// Cores das séries (validadas para daltonismo). Sempre as mesmas para cada lado,
// independentemente da cor da clínica: a cor identifica o lado.
const COR_D = '#257de0'
const COR_E = '#f47230'
const TINTA_SECUNDARIA = '#666666'

const num = formatarNumero

function Marcador({ forma, cor }: { forma: 'circulo' | 'quadrado'; cor: string }) {
  return (
    <svg width="12" height="12" aria-hidden>
      {forma === 'circulo' ? <circle cx="6" cy="6" r="4.5" fill={cor} /> : <rect x="1.5" y="1.5" width="9" height="9" rx="1.5" fill={cor} />}
    </svg>
  )
}

/** Ponto do gráfico: círculo (D) ou quadrado (E), com anel da cor do fundo. */
function pontoForma(forma: 'circulo' | 'quadrado', cor: string, raio: number) {
  return function Ponto(props: { cx?: number; cy?: number; index?: number }) {
    const { cx, cy, index } = props
    if (cx == null || cy == null) return <g key={index} />
    return forma === 'circulo' ? (
      <circle key={index} cx={cx} cy={cy} r={raio} fill={cor} stroke="#fff" strokeWidth={2} />
    ) : (
      <rect key={index} x={cx - raio} y={cy - raio} width={raio * 2} height={raio * 2} rx={1.5} fill={cor} stroke="#fff" strokeWidth={2} />
    )
  }
}

function Dica({ active, payload, unidade, bilateral, rotulos, comparativo }: TooltipContentProps<number, string> & { unidade?: string; bilateral: boolean; rotulos: [string, string]; comparativo: boolean }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload as PontoEvolucao
  const av = textos().avaliacao
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-medium text-slate-900">{formatarData(p.data)}</div>
      {bilateral ? (
        <>
          <div className="flex items-center gap-2 text-slate-700"><Marcador forma="circulo" cor={COR_D} /> {rotulos[0]}: <strong>{num(p.d)} {unidade}</strong></div>
          <div className="flex items-center gap-2 text-slate-700"><Marcador forma="quadrado" cor={COR_E} /> {rotulos[1]}: <strong>{num(p.e)} {unidade}</strong></div>
          {p.deficitPct != null && <div className="mt-1 text-slate-600">{comparativo ? `${av.diferencaPct}:` : av.deficitEntreLados} {num(p.deficitPct)}%</div>}
        </>
      ) : (
        <div className="text-slate-700">{av.resultado}: <strong>{num(p.valor)} {unidade}</strong></div>
      )}
    </div>
  )
}

/** Rótulo só no último ponto de cada linha (rotulagem seletiva). */
function rotuloUltimo(total: number, unidade?: string) {
  return function Rotulo(props: { x?: number | string; y?: number | string; value?: unknown; index?: number }) {
    const { x, y, value, index } = props
    if (index !== total - 1 || value == null || value === '') return null
    return (
      <text x={Number(x) + 10} y={Number(y)} dy={4} fontSize={12} fill="#191919" fontWeight={600}>
        {num(Number(value))}{unidade && unidade.length <= 2 ? unidade : ''}
      </text>
    )
  }
}

export function GraficoEvolucao({ teste, serie }: { teste: ResultadoTeste; serie: PontoEvolucao[] }) {
  const av = useT().avaliacao
  const bilateral = teste.tipo === 'bilateral'
  const comparativo = ehComparativo(teste)
  const rotulos = rotulosDosValores(teste)
  const unidade = nomeUnidade(teste.unidade)
  const titulo = `${nomeTeste(teste)}${unidade ? ` (${unidade})` : ''}`

  if (serie.length === 0) return <p className="text-sm text-slate-500">{av.semResultados}</p>

  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{titulo}</span>
        {bilateral && (
          <span className="flex items-center gap-4 text-xs" style={{ color: TINTA_SECUNDARIA }}>
            <span className="flex items-center gap-1.5"><Marcador forma="circulo" cor={COR_D} /> {rotulos[0]}</span>
            <span className="flex items-center gap-1.5"><Marcador forma="quadrado" cor={COR_E} /> {rotulos[1]}</span>
          </span>
        )}
      </figcaption>

      {serie.length === 1 && <p className="mb-2 text-xs text-slate-500">{av.umaAvaliacao}</p>}

      <div className="h-64 w-full" role="img" aria-label={av.graficoDe(titulo)}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={serie} margin={{ top: 12, right: 44, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#ececec" />
            <XAxis dataKey="data" tickFormatter={dataCurta} tick={{ fontSize: 11, fill: TINTA_SECUNDARIA }} axisLine={{ stroke: '#d4d4d4' }} tickLine={false} padding={{ left: 16, right: 16 }} />
            <YAxis tick={{ fontSize: 11, fill: TINTA_SECUNDARIA }} axisLine={false} tickLine={false} width={40} domain={['auto', 'auto']} padding={{ top: 12, bottom: 12 }} tickFormatter={(v: number) => num(v)} />
            <Tooltip content={(p) => <Dica {...(p as TooltipContentProps<number, string>)} unidade={unidade} bilateral={bilateral} rotulos={rotulos} comparativo={comparativo} />} cursor={{ stroke: '#bdbdbd', strokeWidth: 1 }} />
            {bilateral ? (
              <>
                <Line type="linear" dataKey="d" name={rotulos[0]} stroke={COR_D} strokeWidth={2} dot={pontoForma('circulo', COR_D, 5)} activeDot={pontoForma('circulo', COR_D, 7)} connectNulls isAnimationActive={false}>
                  <LabelList dataKey="d" content={rotuloUltimo(serie.length, unidade)} />
                </Line>
                <Line type="linear" dataKey="e" name={rotulos[1]} stroke={COR_E} strokeWidth={2} dot={pontoForma('quadrado', COR_E, 5)} activeDot={pontoForma('quadrado', COR_E, 7)} connectNulls isAnimationActive={false}>
                  <LabelList dataKey="e" content={rotuloUltimo(serie.length, unidade)} />
                </Line>
              </>
            ) : (
              <Line type="linear" dataKey="valor" name={av.resultado} stroke={COR_D} strokeWidth={2} dot={pontoForma('circulo', COR_D, 5)} activeDot={pontoForma('circulo', COR_D, 7)} isAnimationActive={false}>
                <LabelList dataKey="valor" content={rotuloUltimo(serie.length, unidade)} />
              </Line>
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{av.valoresDe(titulo)}</caption>
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="py-2 pr-4 font-medium">{av.data}</th>
              {bilateral ? (
                <>
                  <th className="py-2 pr-4 text-right font-medium">{rotulos[0]}</th>
                  <th className="py-2 pr-4 text-right font-medium">{rotulos[1]}</th>
                  <th className="py-2 text-right font-medium">{comparativo ? av.diferencaPct : av.deficit}</th>
                </>
              ) : (
                <th className="py-2 text-right font-medium">{av.resultado}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {serie.map((p) => (
              <tr key={p.data} className="border-t border-slate-100">
                <td className="py-2 pr-4">{formatarData(p.data)}</td>
                {bilateral ? (
                  <>
                    <td className="py-2 pr-4 text-right tabular-nums">{num(p.d)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{num(p.e)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {p.deficitPct == null ? (
                        '—'
                      ) : foraDaFaixa(p.deficitPct, teste.faixaOkPct) ? (
                        <span className="inline-flex items-center gap-1 font-medium text-red-700">
                          <AlertTriangle className="size-3.5" aria-hidden /> {num(p.deficitPct)}%<span className="sr-only"> {teste.faixaOkPct ? av.faixaEsperada(teste.faixaOkPct[0], teste.faixaOkPct[1]) : av.acimaDe(LIMITE_ASSIMETRIA_PCT)}</span>
                        </span>
                      ) : (
                        `${num(p.deficitPct)}%`
                      )}
                    </td>
                  </>
                ) : (
                  <td className="py-2 text-right tabular-nums">{num(p.valor)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {bilateral && (
          <p className="mt-2 text-xs text-slate-500">
            {teste.faixaOkPct ? av.foraDaFaixaVermelho(teste.faixaOkPct[0], teste.faixaOkPct[1]) : av.deficitVermelho(LIMITE_ASSIMETRIA_PCT)}
          </p>
        )}
      </div>
    </figure>
  )
}
