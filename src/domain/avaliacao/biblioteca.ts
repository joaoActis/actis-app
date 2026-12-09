// Biblioteca padrão de testes (vinda do sistema anterior). Cada clínica pode
// acrescentar testes personalizados, guardados no banco.
import type { AjusteTeste, CategoriaTeste, DefinicaoTeste, TipoResultado } from './tipos'

type Item = [nome: string, extra?: Partial<DefinicaoTeste>]

function grupo(categoria: CategoriaTeste, regiao: string, tipo: TipoResultado, itens: Item[], padrao: Partial<DefinicaoTeste> = {}): DefinicaoTeste[] {
  return itens.map(([nome, extra]) => ({
    id: `pad-${categoria}-${nome.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}`,
    nome,
    categoria,
    regiao,
    tipo,
    ...padrao,
    ...extra,
  }))
}

const ADEQUADO: [string, string] = ['Adequado', 'Alterado']
const QUEDA_PELVICA = { rotulo: 'Queda pélvica', opcoes: ['Não', 'Leve', 'Moderada', 'Acentuada'] }

export const BIBLIOTECA_PADRAO: DefinicaoTeste[] = [
  ...grupo('ortopedico', 'MMII — Joelho', 'qualitativo', [
    ['Teste de Apley'], ['Teste de McMurray'], ['Thessaly Test'], ['Teste de Gaveta Anterior'], ['Teste de Lachman'], ['Pivot Shift Test'],
  ]),
  ...grupo('ortopedico', 'MMII — Quadril', 'qualitativo', [['FADIR Test'], ['Teste de Patrick Faber'], ['Adductor Squeeze Test']]),

  ...grupo('flexibilidade', 'MMII — Quadril', 'bilateral', [
    ['Rot. Interna de Quadril', { referencia: '30–40°' }],
    ['Rot. Externa de Quadril', { referencia: '40–60°' }],
    ['Flexão de Quadril'],
  ], { unidade: '°' }),
  ...grupo('flexibilidade', 'MMII — Quadril', 'unico', [['Knee Extension Prone']], { unidade: '°' }),
  ...grupo('flexibilidade', 'MMII — Quadril', 'qualitativo', [['Teste de Thomas']]),
  ...grupo('flexibilidade', 'MMII — Joelho / Isquiotibiais', 'bilateral', [
    ['Flexão de Joelho'],
    ['Flexib. de Isquiotibiais', { referencia: '> 150°' }],
  ], { unidade: '°' }),
  ...grupo('flexibilidade', 'MMII — Tornozelo', 'bilateral', [['Dorsiflexão de Tornozelo', { referencia: '> 45° (> 36° funcional)' }]], { unidade: '°' }),
  ...grupo('flexibilidade', 'MMSS — Ombro', 'bilateral', [
    ['Rot. Externa de Ombro', { referencia: '150°' }],
    ['Rot. Interna de Ombro', { referencia: '90°' }],
    ['Arco Total Glenoumeral'],
    ['Flexibilidade de Peitoral'],
  ], { unidade: '°' }),
  ...grupo('flexibilidade', 'Tronco — Torácica', 'bilateral', [['Rot. Torácica 90/90'], ['Rotação Torácica'], ['Extensão Torácica']], { unidade: '°' }),

  ...grupo('funcional', 'MMII — Hop Tests', 'bilateral', [
    ['Single Hop Test', { unidade: 'cm' }],
    ['Triple Hop Test', { unidade: 'cm' }],
    ['Crossover Hop Test', { unidade: 'cm' }],
    ['Meter Timed Hop', { unidade: 's', melhor: 'menor' }],
    ['Square Hop Test', { unidade: 's', melhor: 'menor' }],
    ['Side Hop Test', { unidade: 'reps' }],
  ]),
  ...grupo('funcional', 'MMII — Jump Tests', 'bilateral', [['CMJ Unilateral', { unidade: 'cm' }]]),
  // CMJ e SJ do mesmo atleta: aqui a diferença esperada fica entre 10% e 20%.
  ...grupo('funcional', 'MMII — Jump Tests', 'bilateral', [['CMJ / Squat Jump', { unidade: 'cm', campos: ['CMJ', 'Squat Jump (SJ)'], faixaOkPct: [10, 20] }]]),
  ...grupo('funcional', 'MMII — Função Muscular', 'bilateral', [
    ['Single Leg Bridge Test', { unidade: 'reps', referencia: '> 26 reps' }],
    // O id antigo é mantido para não perder o histórico nem os ajustes da clínica.
    ['Ponte Pélvica Unilateral Isométrica', { id: 'pad-funcional-ponte-pelvica-unilateral', unidade: 's', escalaLado: QUEDA_PELVICA }],
    ['Side Plank Test', { unidade: 's' }],
    ['Single Leg Heel Raise', { unidade: 'reps' }],
  ]),
  ...grupo('funcional', 'MMII — Função Muscular', 'qualitativo', [['Agach. Unipodal Plano Inclinado']]),
  ...grupo('funcional', 'Global — Qualitativos', 'qualitativo', [
    ['Agachamento Bipodal (Squat)'], ['Split Squat'], ['SL Squat (Unipodal)'], ['Lateral Step Down'],
  ], { opcoes: ADEQUADO }),

  ...grupo('demais', 'Global — Capacidade Funcional', 'unico', [
    ['TUG Usual', { unidade: 's', melhor: 'menor' }],
    ['TUG Máximo', { unidade: 's', melhor: 'menor' }],
    ['Vel. Marcha Usual', { unidade: 'm/s' }],
    ['Vel. Marcha Máxima', { unidade: 'm/s' }],
    ['TLS 5 rep', { unidade: 's', melhor: 'menor' }],
    ['TLS 30s', { unidade: 'reps' }],
    ['TLS 1min', { unidade: 'reps' }],
    ['TC6', { unidade: 'm' }],
    ['TD6', { unidade: 'steps' }],
  ]),
  ...grupo('demais', 'Global — Força / Respiratório', 'unico', [
    ['Handgrip (Dinamometria)', { unidade: 'kg' }],
    ['PI-máx', { unidade: 'cmH₂O' }],
    ['PE-máx', { unidade: 'cmH₂O' }],
  ]),
  ...grupo('demais', 'Global — Equilíbrio', 'unico', [['SPPB — Pontuação Total', { unidade: 'pontos' }]]),
]


/**
 * Biblioteca da clínica: testes padrão (com a referência/faixa de risco ajustada pela clínica,
 * quando houver) + testes personalizados. Arquivados só entram com `incluirArquivados`.
 */
export function montarBiblioteca(personalizados: DefinicaoTeste[], ajustes: AjusteTeste[], incluirArquivados = false): DefinicaoTeste[] {
  const porId = new Map(ajustes.map((a) => [a.id, a]))
  const padrao = BIBLIOTECA_PADRAO.map((t) => {
    const a = porId.get(t.id)
    // Um campo presente no ajuste (mesmo vazio) substitui o valor padrão.
    return a ? { ...t, ...(a.referencia !== undefined && { referencia: a.referencia }), ...(a.faixaRisco !== undefined && { faixaRisco: a.faixaRisco }) } : t
  })
  const proprios = personalizados.filter((t) => incluirArquivados || !t.arquivado).map((t) => ({ ...t, personalizado: true, regiao: 'Personalizados' }))
  return [...padrao, ...proprios]
}

/**
 * Referência e faixa de risco a mostrar para um resultado: as atuais da biblioteca, se o teste
 * ainda existir nela; senão, a cópia guardada na avaliação.
 */
export function referenciasDo(r: { testeId: string; referencia?: string; faixaRisco?: string }, biblioteca: DefinicaoTeste[]): { referencia: string; faixaRisco: string } {
  const def = biblioteca.find((t) => t.id === r.testeId)
  const fonte = def ?? r
  return { referencia: fonte.referencia?.trim() ?? '', faixaRisco: fonte.faixaRisco?.trim() ?? '' }
}
