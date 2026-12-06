/**
 * Declara os textos de uma área do app nos três idiomas.
 * O português define o formato; inglês e espanhol precisam ter exatamente as mesmas chaves
 * (o TypeScript acusa qualquer tradução faltando).
 */
export function textos<T>(d: { pt: T; en: NoInfer<T>; es: NoInfer<T> }) {
  return d
}
