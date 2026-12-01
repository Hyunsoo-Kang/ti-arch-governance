import { extractText, getDocumentProxy } from 'unpdf'

/** PDF 쪽별 글과 쪽 수. 암호가 걸렸으면 encrypted를 던진다(research R7) */
export async function readPdf(bytes: Uint8Array): Promise<{ pages: string[] }> {
  try {
    const doc = await getDocumentProxy(new Uint8Array(bytes))
    const { text } = await extractText(doc, { mergePages: false })
    return { pages: text }
  } catch (error) {
    if (error instanceof Error && /password/i.test(`${error.name} ${error.message}`))
      throw new Error('encrypted', { cause: error })
    throw error
  }
}
