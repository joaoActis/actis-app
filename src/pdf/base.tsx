// Peças comuns dos relatórios em PDF: fonte, cabeçalho com a marca, rodapé, seções e tabelas.
// Este módulo (e a biblioteca de PDF) só é carregado quando alguém pede um relatório.
import { Document, Font, Image, Page, Path, pdf, Rect, StyleSheet, Svg, Text, View } from '@react-pdf/renderer'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import f400 from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff?url'
import f600 from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff?url'
import f700 from '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff?url'
import type { Clinica } from '../clinica/tipos'
import { COR_PADRAO, NOME_PRODUTO, TINTA_PRODUTO, visualPersonalizado } from '../config/produto'
import { t } from '../i18n'
import { formatarData, hoje } from '../lib/datas'

Font.register({
  family: 'Jakarta',
  fonts: [{ src: f400 }, { src: f600, fontWeight: 600 }, { src: f700, fontWeight: 700 }],
})
// Não quebra palavras com hífen no meio.
Font.registerHyphenationCallback((palavra) => [palavra])

export const TINTA = '#191919'
export const TINTA_2 = '#555555'
export const LINHA = '#e2e2e2'
export const COR_D = '#257de0'
export const COR_E = '#f47230'
export const VERMELHO = '#b42318'
export const VERDE = '#067647'

export const estilos = StyleSheet.create({
  // Sem lineHeight na página: herdado pelo número da página, ele faz o texto dinâmico sumir.
  pagina: { fontFamily: 'Jakarta', fontSize: 9, color: TINTA, paddingTop: 36, paddingBottom: 60, paddingHorizontal: 40 },
  secao: { marginTop: 16 },
  tituloSecao: { fontSize: 11, fontWeight: 700, marginBottom: 6 },
  rotulo: { fontSize: 7.5, color: TINTA_2 },
  pequeno: { fontSize: 7.5, color: TINTA_2 },
  negrito: { fontWeight: 600 },
})

/** Fonte tem só os caracteres latinos: troca símbolos que não existem nela. */
export function limpar(texto: string): string {
  return texto.replace(/₂/g, '2').replace(/→/g, '>').replace(/[^\u0000-ɏ -⁯€™−°×]/g, '')
}

export interface Marca {
  cor: string
  logo: string | null // imagem PNG (data URL), já convertida
  nomeClinica: string
}

/** Cor e logo da clínica no plano Personalizado; no Essencial, a identidade do app. */
export async function marcaDa(clinica: Clinica): Promise<Marca> {
  const propria = visualPersonalizado(clinica)
  return {
    cor: propria ? clinica.corDestaque : COR_PADRAO,
    logo: propria && clinica.logoUrl ? await imagemParaPng(clinica.logoUrl) : null,
    nomeClinica: clinica.nome,
  }
}

/** O gerador de PDF só aceita PNG/JPEG: converte a logo (que pode ser WebP) para PNG. */
async function imagemParaPng(url: string): Promise<string | null> {
  try {
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.src = url
    await img.decode()
    const lado = 240
    const escala = Math.min(lado / img.naturalWidth, lado / img.naturalHeight, 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } catch {
    return null // sem logo, o relatório sai só com o nome da clínica
  }
}

function SimboloProduto({ tamanho }: { tamanho: number }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 64 64">
      <Rect width={64} height={64} rx={16} fill={COR_PADRAO} />
      <Path d="M12 34h10l5-12 9 22 5-10h11" fill="none" stroke={TINTA_PRODUTO} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

function Cabecalho({ marca, titulo, subtitulo }: { marca: Marca; titulo: string; subtitulo?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: marca.cor, marginBottom: 4 }}>
      {marca.logo ? (
        <Image src={marca.logo} style={{ maxWidth: 90, maxHeight: 40, marginRight: 12, objectFit: 'contain' }} />
      ) : (
        <View style={{ marginRight: 10 }}>
          <SimboloProduto tamanho={30} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: 700 }}>{limpar(marca.nomeClinica)}</Text>
        <Text style={{ fontSize: 9, color: TINTA_2 }}>{titulo}</Text>
      </View>
      {subtitulo && <Text style={{ fontSize: 9, color: TINTA_2, textAlign: 'right', maxWidth: 200 }}>{subtitulo}</Text>}
    </View>
  )
}

// Rodapé: elementos "fixed" com posição absoluta, filhos diretos da página (repetem em todas).
function rodape(confidencial?: boolean) {
  const p = t().pdf
  const base = { position: 'absolute' as const, fontSize: 7, color: TINTA_2 }
  return [
    <View key="linha" fixed style={{ position: 'absolute', bottom: 46, left: 40, right: 40, height: 0.5, backgroundColor: LINHA }} />,
    <Text key="gerado" fixed style={{ ...base, lineHeight: 1.4, bottom: 22, left: 40, right: 140 }}>
      {p.geradoEm(NOME_PRODUTO, formatarData(hoje()))}
      {confidencial ? `\n${p.confidencial}` : ''}
    </Text>,
    <Text key="pagina" fixed style={{ ...base, bottom: 33, left: 40, right: 40, textAlign: 'right' }} render={({ pageNumber, totalPages }) => p.pagina(pageNumber, totalPages ?? pageNumber)} />,
  ]
}

export function Relatorio({ marca, titulo, subtitulo, confidencial, children }: { marca: Marca; titulo: string; subtitulo?: string; confidencial?: boolean; children: ReactNode }) {
  return (
    <Document title={`${titulo} — ${marca.nomeClinica}`} author={marca.nomeClinica} creator={NOME_PRODUTO} producer={NOME_PRODUTO}>
      <Page size="A4" style={estilos.pagina}>
        <Cabecalho marca={marca} titulo={titulo} subtitulo={subtitulo} />
        {children}
        {rodape(confidencial)}
      </Page>
    </Document>
  )
}

/**
 * Seção com título. Para o título nunca ficar sozinho no pé da página, ele é mantido
 * junto com o primeiro bloco de conteúdo (exceto tabelas, que podem ocupar várias páginas).
 */
export function Secao({ titulo, cor, children, quebra }: { titulo: string; cor: string; children: ReactNode; quebra?: boolean }) {
  const blocos = Children.toArray(children).filter(Boolean)
  const primeiro = blocos[0]
  const longo = isValidElement(primeiro) && (primeiro.type === Tabela || (primeiro.type as { quebravel?: boolean }).quebravel)
  const juntar = primeiro != null && !longo
  const cabeca = (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }} minPresenceAhead={60}>
      <View style={{ width: 3, height: 11, backgroundColor: cor, marginRight: 6, borderRadius: 1 }} />
      <Text style={{ fontSize: 11, fontWeight: 700 }}>{titulo}</Text>
    </View>
  )
  return (
    <View style={estilos.secao} break={quebra}>
      {juntar ? (
        <View wrap={false}>
          {cabeca}
          {primeiro}
        </View>
      ) : (
        cabeca
      )}
      {juntar ? blocos.slice(1) : blocos}
    </View>
  )
}

/** Pares rótulo/valor em grade (só os preenchidos). */
export function Campos({ itens, colunas = 3 }: { itens: [string, string | number | null | undefined][]; colunas?: number }) {
  const preenchidos = itens.filter(([, v]) => v != null && String(v).trim() !== '')
  if (!preenchidos.length) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {preenchidos.map(([r, v]) => (
        <View key={r} style={{ width: `${100 / colunas}%`, paddingRight: 8, marginBottom: 6 }} wrap={false}>
          <Text style={estilos.rotulo}>{r}</Text>
          <Text>{limpar(String(v))}</Text>
        </View>
      ))}
    </View>
  )
}

/** Texto longo com rótulo (anamnese, metas…). */
export function Paragrafo({ rotulo, texto }: { rotulo: string; texto: string | null | undefined }) {
  if (!texto?.trim()) return null
  // Subtítulo em negrito e escuro; o texto fica recuado ao lado de um fio cinza, para cada bloco se separar do outro.
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={{ fontSize: 9, fontWeight: 700, color: TINTA, marginBottom: 3 }} minPresenceAhead={24}>
        {rotulo}
      </Text>
      <View style={{ borderLeftWidth: 1.5, borderLeftColor: LINHA, paddingLeft: 7 }}>
        <Text style={{ color: '#2b2b2b' }}>{limpar(texto.trim())}</Text>
      </View>
    </View>
  )
}

export interface Coluna<T> {
  titulo: string
  largura: number // proporção
  direita?: boolean
  valor: (linha: T) => ReactNode
}

export function Tabela<T>({ colunas, linhas, total }: { colunas: Coluna<T>[]; linhas: T[]; total?: ReactNode[] }) {
  const celula = (c: Coluna<T>, conteudo: ReactNode, i: number, negrito = false) => (
    <View key={i} style={{ flex: c.largura, paddingHorizontal: 3 }}>
      {typeof conteudo === 'string' || typeof conteudo === 'number' ? (
        <Text style={{ textAlign: c.direita ? 'right' : 'left', fontWeight: negrito ? 600 : 400 }}>{typeof conteudo === 'string' ? limpar(conteudo) : conteudo}</Text>
      ) : (
        conteudo
      )}
    </View>
  )
  return (
    <View>
      <View style={{ flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: TINTA_2, paddingBottom: 3 }} fixed>
        {colunas.map((c, i) => (
          <View key={i} style={{ flex: c.largura, paddingHorizontal: 3 }}>
            <Text style={{ fontSize: 7.5, color: TINTA_2, fontWeight: 600, textAlign: c.direita ? 'right' : 'left' }}>{c.titulo}</Text>
          </View>
        ))}
      </View>
      {linhas.map((l, j) => (
        <View key={j} wrap={false} style={{ flexDirection: 'row', paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: LINHA }}>
          {colunas.map((c, i) => celula(c, c.valor(l), i))}
        </View>
      ))}
      {total && (
        <View wrap={false} style={{ flexDirection: 'row', paddingVertical: 3 }}>
          {colunas.map((c, i) => celula(c, total[i] ?? '', i, true))}
        </View>
      )}
    </View>
  )
}

/** Assinatura: nome, registro profissional (ex.: CREFITO), quando cadastrado, e a função. */
export function Assinatura({ nome, registro }: { nome: string; registro?: string }) {
  return (
    <View wrap={false} style={{ marginTop: 36, width: 220 }}>
      <View style={{ borderTopWidth: 0.75, borderTopColor: TINTA, paddingTop: 4 }}>
        <Text style={estilos.negrito}>{limpar(nome)}</Text>
        {registro?.trim() && <Text style={estilos.pequeno}>{limpar(registro.trim())}</Text>}
        <Text style={estilos.pequeno}>{t().pdf.responsavel}</Text>
      </View>
    </View>
  )
}

/** Gera o PDF e entrega ao navegador para baixar. */
export async function baixarPdf(documento: ReactElement, nomeArquivo: string) {
  const blob = await pdf(documento as Parameters<typeof pdf>[0]).toBlob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** Nome de arquivo sem acentos nem espaços. */
export function nomeArquivo(...partes: string[]) {
  return (
    partes
      .join('-')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') + '.pdf'
  )
}
