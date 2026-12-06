import { describe, expect, it } from 'vitest'
import { CORES_SUGERIDAS, corHexValida, corLegivelComTextoBranco } from './cor'

describe('cor de destaque', () => {
  it('valida formato #RRGGBB', () => {
    expect(corHexValida('#0f766e')).toBe(true)
    expect(corHexValida('0f766e')).toBe(false)
    expect(corHexValida('#fff')).toBe(false)
  })

  it('recusa cores claras demais para texto branco', () => {
    expect(corLegivelComTextoBranco('#ffff00')).toBe(false)
    expect(corLegivelComTextoBranco('#d4a820')).toBe(false) // dourado claro
    expect(corLegivelComTextoBranco('#000000')).toBe(true)
  })

  it('todas as cores sugeridas são legíveis', () => {
    for (const cor of CORES_SUGERIDAS) expect(corLegivelComTextoBranco(cor), cor).toBe(true)
  })
})
