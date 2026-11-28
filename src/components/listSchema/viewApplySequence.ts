/** Invalidates a staged saved-view application when a newer query takes over. */
export class ViewApplySequence {
  private sequence = 0;

  begin() {
    this.sequence += 1;
    return this.sequence;
  }

  invalidate() {
    this.sequence += 1;
  }

  isCurrent(sequence: number, signal?: AbortSignal) {
    return sequence === this.sequence && !signal?.aborted;
  }
}
