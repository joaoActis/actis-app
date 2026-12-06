// Utilitários de cor para a cor de destaque da clínica.
// Texto branco precisa ficar legível sobre a cor escolhida (contraste mínimo 4,5:1 — WCAG AA).

export const CORES_SUGERIDAS = ['#0b6b66', '#1d4ed8', '#7c3aed', '#be123c', '#b45309', '#15803d', '#334155', '#7a5f00']

export function corHexValida(cor: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(cor)
}

function luminancia(cor: string): number {
  const canais = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
  const [r, g, b] = canais.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrasteComBranco(cor: string): number {
  return 1.05 / (luminancia(cor) + 0.05)
}

export function corLegivelComTextoBranco(cor: string): boolean {
  return corHexValida(cor) && contrasteComBranco(cor) >= 4.5
}
