import { finished } from 'node:stream/promises'
import { promisify } from 'node:util'
import { fromBuffer, type Entry, type ZipFile } from 'yauzl'

const EXPANDED_LIMIT = 8 * 1024 * 1024
const ENTRY_LIMIT = 128

class ArchiveLimitError extends Error {}

function openArchive(bytes: Uint8Array): Promise<ZipFile> {
  return new Promise((resolve, reject) => {
    fromBuffer(
      Buffer.from(bytes),
      { lazyEntries: true, autoClose: false, strictFileNames: true, validateEntrySizes: true },
      (error, file) => (error ? reject(error) : resolve(file)),
    )
  })
}

async function consumeEntry(archive: ZipFile, entry: Entry): Promise<void> {
  const stream = await promisify(archive.openReadStream.bind(archive))(entry)
  // yauzl checks actual inflated bytes against the declared size while the stream is consumed.
  const consumed = finished(stream, { cleanup: true })
  stream.resume()
  await consumed
}

export async function validateAdrWorkbookArchive(bytes: Uint8Array): Promise<string | null> {
  let archive: ZipFile | undefined
  try {
    archive = await openArchive(bytes)
    if (archive.entryCount > ENTRY_LIMIT) throw new ArchiveLimitError()
    const zip = archive
    const names = new Set<string>()
    let totalSize = 0
    await new Promise<void>((resolve, reject) => {
      zip.once('error', reject)
      zip.once('end', resolve)
      zip.on('entry', (entry: Entry) => {
        if (names.has(entry.fileName)) {
          reject(new Error('Duplicate ZIP entry'))
          return
        }
        names.add(entry.fileName)
        totalSize += entry.uncompressedSize
        if (totalSize > EXPANDED_LIMIT) {
          reject(new ArchiveLimitError())
          return
        }
        void consumeEntry(zip, entry).then(() => zip.readEntry(), reject)
      })
      zip.readEntry()
    })
    return null
  } catch (error) {
    return error instanceof ArchiveLimitError
      ? 'Excel 파일의 압축 해제 크기 또는 내부 파일 수가 허용 범위를 넘었습니다'
      : '올바른 XLSX 파일을 선택해 주세요'
  } finally {
    archive?.close()
  }
}
