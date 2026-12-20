import type { Command } from './commands';
import type { Score } from './model';

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
}

/** Command history stack with undo/redo and optional coalescing. */
export class History {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];
  private readonly limit: number;

  constructor(limit = 200) {
    this.limit = limit;
  }

  execute(score: Score, command: Command): Command {
    command.do(score);
    const top = this.undoStack[this.undoStack.length - 1];
    if (top && top.mergeWith?.(command)) {
      // Coalesced into the previous command; its undo data is preserved.
    } else {
      this.undoStack.push(command);
      if (this.undoStack.length > this.limit) {
        this.undoStack.splice(0, this.undoStack.length - this.limit);
      }
    }
    this.redoStack = [];
    return command;
  }

  undo(score: Score): Command | null {
    const command = this.undoStack.pop();
    if (!command) return null;
    command.undo(score);
    this.redoStack.push(command);
    return command;
  }

  redo(score: Score): Command | null {
    const command = this.redoStack.pop();
    if (!command) return null;
    command.do(score);
    this.undoStack.push(command);
    return command;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undoLabel(): string | null {
    return this.undoStack[this.undoStack.length - 1]?.label ?? null;
  }

  redoLabel(): string | null {
    return this.redoStack[this.redoStack.length - 1]?.label ?? null;
  }

  state(): HistoryState {
    return {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      undoLabel: this.undoLabel(),
      redoLabel: this.redoLabel(),
    };
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }

  get length(): number {
    return this.undoStack.length;
  }
}
