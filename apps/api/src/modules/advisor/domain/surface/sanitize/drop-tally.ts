import type { DropReason } from '../catalog.js'

export type Dropped = Partial<Record<DropReason, number>>

export class DropTally {
  readonly counts: Dropped = {}

  add(reason: DropReason, n = 1): void {
    if (n > 0) this.counts[reason] = (this.counts[reason] ?? 0) + n
  }
}
