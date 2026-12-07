// Utilitários de cor para a cor de destaque (do app ou da clínica).
// Qualquer cor válida pode ser usada: o app calcula sozinho a cor do texto que vai por cima
// dela e um tom mais escuro para textos sobre fundo branco (contraste mínimo 4,5:1 — WCAG AA).

export const CORES_SUGERIDAS = ['#d4a017', '#0b6b66', '#1d4ed8', '#7c3aed', '#be123c', '#b45309', '#15803d', '#334155']

/** Texto escuro usado sobre cores de destaque claras (ex.: o dourado do app). */
export const TINTA_ESCURA = '#231a04'

export function corHexValida(cor: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(cor)
}

function canais(cor: string): number[] {
  return [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16))
}

function luminancia(cor: string): number {
  const [r, g, b] = canais(cor).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

export function contrasteComBranco(cor: string): number {
  return contraste(cor, '#ffffff')
}

export function corLegivelComTextoBranco(cor: string): boolean {
  return corHexValida(cor) && contrasteComBranco(cor) >= 4.5
}

/** Cor aceita como destaque: válida e visível sobre o fundo branco (o texto por cima é ajustado sozinho). */
export function corDestaqueAceitavel(cor: string): boolean {
  return corHexValida(cor) && contrasteComBranco(cor) >= 1.8
}

function escurecer(cor: string, fracao: number): string {
  return '#' + canais(cor).map((v) => Math.round(v * (1 - fracao)).toString(16).padStart(2, '0')).join('')
}

/**
 * A partir da cor de destaque: `tinta` = cor do texto sobre ela; `texto` = a própria cor,
 * escurecida o necessário para ser lida sobre fundo branco.
 */
export function paletaDaMarca(cor: string): { tinta: string; texto: string } {
  if (!corHexValida(cor)) return { tinta: '#ffffff', texto: '#0f172a' }
  const tinta = contrasteComBranco(cor) >= 4.5 || contraste(cor, TINTA_ESCURA) < contrasteComBranco(cor) ? '#ffffff' : TINTA_ESCURA
  let texto = cor
  for (let f = 0.05; contrasteComBranco(texto) < 5 && f < 1; f += 0.05) texto = escurecer(cor, f)
  return { tinta, texto }
}
