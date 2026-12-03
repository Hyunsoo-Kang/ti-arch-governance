const KB = 1024

export function fileSize(bytes: number): string {
  return bytes >= KB * KB ? `${(bytes / KB / KB).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / KB))}KB`
}
