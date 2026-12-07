// Nome provisório do produto. Troque aqui quando o nome definitivo for escolhido
// (lembre de atualizar também index.html e public/manifest.webmanifest).
export const NOME_PRODUTO = 'Actis System'

// Identidade visual própria do app (plano Essencial): branco com dourado.
export const COR_PADRAO = '#d4a017' // dourado
export const TINTA_PRODUTO = '#231a04' // traço/texto escuro sobre o dourado (= TINTA_ESCURA de lib/cor.ts)

// ── Planos ──────────────────────────────────────────────────────────
// O plano da clínica é definido pela administração do sistema (nunca pelo próprio usuário).
// Para mudar o que cada plano inclui, altere só esta tabela.
export type Plano = 'essencial' | 'personalizado'

export const PLANOS: Record<Plano, { nome: string; personalizarVisual: boolean }> = {
  essencial: { nome: 'Essencial', personalizarVisual: false },
  personalizado: { nome: 'Personalizado', personalizarVisual: true },
}

export function planoDa(clinica: { plano?: Plano }): Plano {
  return clinica.plano && clinica.plano in PLANOS ? clinica.plano : 'essencial'
}

/** A clínica pode usar a própria cor e logo no app e nos relatórios? */
export function visualPersonalizado(clinica: { plano?: Plano }): boolean {
  return PLANOS[planoDa(clinica)].personalizarVisual
}
