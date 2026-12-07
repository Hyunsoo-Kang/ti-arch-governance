import { extractText, getDocumentProxy } from 'unpdf'

/** 암호가 걸려 글을 꺼낼 수 없는 파일(research R7). 깨진 파일과 다른 안내를 하려고 따로 둔다 */
export class EncryptedFileError extends Error {
  constructor(options?: ErrorOptions) {
    super('암호가 걸린 파일', options)
    this.name = 'EncryptedFileError'
  }
}

/** PDF 쪽별 글과 쪽 수. 암호가 걸렸으면 EncryptedFileError를 던진다 */
export async function readPdf(bytes: Uint8Array): Promise<{ pages: string[] }> {
  try {
    const doc = await getDocumentProxy(new Uint8Array(bytes))
    const { text } = await extractText(doc, { mergePages: false })
    return { pages: text }
  } catch (error) {
    // unpdf(pdf.js)는 암호 오류를 이름·문구로만 알린다
    if (error instanceof Error && /password/i.test(`${error.name} ${error.message}`))
      throw new EncryptedFileError({ cause: error })
    throw error
  }
}
