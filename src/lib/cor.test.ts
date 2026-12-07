import { describe, expect, it } from 'vitest'
import { CORES_SUGERIDAS, contraste, contrasteComBranco, corDestaqueAceitavel, corHexValida, corLegivelComTextoBranco, paletaDaMarca } from './cor'

describe('cor de destaque', () => {
  it('valida formato #RRGGBB', () => {
    expect(corHexValida('#0f766e')).toBe(true)
    expect(corHexValida('0f766e')).toBe(false)
    expect(corHexValida('#fff')).toBe(false)
  })

  it('sabe quando o texto branco é legível', () => {
    expect(corLegivelComTextoBranco('#ffff00')).toBe(false)
    expect(corLegivelComTextoBranco('#d4a017')).toBe(false) // dourado
    expect(corLegivelComTextoBranco('#000000')).toBe(true)
  })

  it('aceita o dourado, mas recusa cores que somem no branco', () => {
    expect(corDestaqueAceitavel('#d4a017')).toBe(true)
    expect(corDestaqueAceitavel('#fff8e0')).toBe(false)
  })

  it('para toda cor sugerida, texto por cima e texto no branco ficam legíveis', () => {
    for (const cor of CORES_SUGERIDAS) {
      const { tinta, texto } = paletaDaMarca(cor)
      expect(contraste(cor, tinta), cor).toBeGreaterThanOrEqual(4.5)
      expect(contrasteComBranco(texto), cor).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('no dourado, o texto por cima é escuro', () => {
    expect(paletaDaMarca('#d4a017').tinta).not.toBe('#ffffff')
  })
})
