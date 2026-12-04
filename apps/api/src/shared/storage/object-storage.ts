export interface ObjectStorage {
  readonly available: boolean
  uploadUrl(key: string, mediaType: string, sizeBytes: number): Promise<{ url: string; expiresAt: Date }>
  downloadUrl(key: string, fileName: string): Promise<string>
  read(key: string, maxBytes?: number): Promise<Uint8Array | null>
  remove(key: string, signal?: AbortSignal): Promise<void>
}
