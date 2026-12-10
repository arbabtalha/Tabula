/**
 * Operation history with undo / redo / reset.
 *
 * Memory model: each state is a Dataset whose columns are copy-on-write, so
 * unchanged column arrays are shared between states. History depth is capped
 * (`maxEntries`); the very first state (the original import) is always kept so
 * "reset to original" always works, even after the cap trims older steps.
 */
import type { CleaningOp, Dataset, HistoryEntry, OpStats } from '../types';
import { applyOp, opLabelKey, opLabelParams } from './cleanOps';

export class HistoryManager {
  private states: Dataset[];
  private entriesList: HistoryEntry[] = [];
  private pointer = 0; // index into states
  private maxEntries: number;

  constructor(initial: Dataset, maxEntries = 50) {
    this.states = [initial];
    this.maxEntries = Math.max(1, maxEntries);
  }

  current(): Dataset {
    return this.states[this.pointer]!;
  }

  /** The original imported dataset (states[0]) is never dropped. */
  original(): Dataset {
    return this.states[0]!;
  }

  /** Applied-op entries describing every step after `original()`. */
  entries(): HistoryEntry[] {
    return this.entriesList.slice(0, this.pointer);
  }

  index(): number {
    return this.pointer;
  }

  canUndo(): boolean {
    return this.pointer > 0;
  }

  canRedo(): boolean {
    return this.pointer < this.states.length - 1;
  }

  apply(op: CleaningOp): { dataset: Dataset; stats: OpStats } {
    const { dataset, stats } = applyOp(this.current(), op);
    // drop any redo branch
    this.states = this.states.slice(0, this.pointer + 1);
    this.entriesList = this.entriesList.slice(0, this.pointer);

    this.states.push(dataset);
    this.entriesList.push({
      op,
      stats,
      appliedAt: Date.now(),
      labelKey: opLabelKey(op),
      labelParams: opLabelParams(op),
    });
    this.pointer++;

    // cap depth: drop the oldest *step* (never the original state)
    while (this.entriesList.length > this.maxEntries) {
      this.entriesList.shift();
      this.states.splice(1, 1);
      this.pointer--;
    }

    return { dataset, stats };
  }

  undo(): Dataset {
    if (this.canUndo()) this.pointer--;
    return this.current();
  }

  redo(): Dataset {
    if (this.canRedo()) this.pointer++;
    return this.current();
  }

  reset(): Dataset {
    this.states = [this.states[0]!];
    this.entriesList = [];
    this.pointer = 0;
    return this.current();
  }
}
