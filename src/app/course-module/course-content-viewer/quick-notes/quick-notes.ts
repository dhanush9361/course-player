import { Component, computed, effect, input, signal, untracked } from '@angular/core';

interface Note {
  id: string;
  sectionId: number | null;
  text: string;
  updatedAt: number;
}

/** Quick Notes card. There is no notes API yet, so notes are kept in this browser only. */
@Component({
  selector: 'app-quick-notes',
  host: { class: 'flex min-h-[220px] flex-1 flex-col rounded-xl bg-white p-3 shadow-sm' },
  template: `
    @if (openId() === null) {
      <div class="mb-2 flex items-center justify-between px-1">
        <h2 class="text-[13px] font-semibold">Quick Notes</h2>
        <button type="button" class="grid size-5 place-items-center rounded-full bg-[#61b7c5] text-[14px] leading-none text-white"
          aria-label="New note" (click)="newNote()">+</button>
      </div>
      <ul class="min-h-0 flex-1 space-y-2 overflow-y-auto">
        @for (note of sortedNotes(); track note.id) {
          <li>
            <button type="button" data-no-teal-hover
              class="block w-full rounded-lg border border-transparent bg-[#f6f6f6] p-2 text-left hover:border-[#61b7c5]"
              (click)="open(note)">
              <span class="block truncate text-[10px] font-semibold">{{ title(note) }}</span>
              <span class="mt-0.5 flex gap-2 text-[9px] text-neutral-500">
                @if (note.updatedAt) {
                  <span class="shrink-0">{{ dateLabel(note) }}</span>
                }
                <span class="truncate">{{ preview(note) }}</span>
              </span>
            </button>
          </li>
        } @empty {
          <li class="px-1 text-[10px] text-neutral-500">No notes yet. Tap + to add one.</li>
        }
      </ul>
      <span class="px-1 text-[9px] text-red-600" role="status">{{ status() }}</span>
    } @else {
      <div class="mb-2 flex items-center justify-between px-1">
        <button type="button" class="text-[10px] font-semibold text-[#3e8d99]" (click)="close()">‹ Notes</button>
        <button type="button" class="text-[9px] font-semibold text-red-600" (click)="remove()">Delete</button>
      </div>
      <div class="flex min-h-0 flex-1 flex-col rounded-lg bg-[#f6f6f6] p-2">
        <textarea
          #box
          class="min-h-0 flex-1 resize-none bg-transparent text-[10px] leading-relaxed outline-none"
          placeholder="Write your notes here"
          aria-label="Note"
          [value]="draft()"
          (input)="write(box.value)"
        ></textarea>
        <div class="flex items-center justify-between gap-2 pt-1">
          <button type="button" class="grid size-4 place-items-center rounded-full bg-[#61b7c5] text-[12px] leading-none text-white"
            aria-label="Add a new line" (click)="write(draft() + '\\n• '); box.focus()">+</button>
          <span class="flex-1 text-right text-[9px] text-neutral-500" role="status">{{ status() }}</span>
          <button type="button" class="h-6 rounded-md bg-[#61b7c5] px-3 text-[9px] font-medium text-white hover:bg-[#489daa]"
            (click)="close()">Save Notes</button>
        </div>
      </div>
    }
  `,
})
export class QuickNotes {
  readonly courseId = input.required<number>();
  readonly sectionId = input<number | null>(null);

  readonly openId = signal<string | null>(null);
  readonly draft = signal('');
  readonly status = signal('');
  private readonly notes = signal<Note[]>([]);
  readonly sortedNotes = computed(() => [...this.notes()].sort((a, b) => b.updatedAt - a.updatedAt));

  constructor() {
    effect(() => {
      const courseId = this.courseId();
      untracked(() => {
        this.notes.set(this.load(courseId));
        this.openId.set(null);
        this.status.set('');
      });
    });
  }

  newNote(): void {
    this.openId.set(`${Date.now()}`);
    this.draft.set('');
    this.status.set('');
  }

  open(note: Note): void {
    this.openId.set(note.id);
    this.draft.set(note.text);
    this.status.set('');
  }

  close(): void {
    this.openId.set(null);
  }

  write(text: string): void {
    const id = this.openId();
    if (id === null) return;
    this.draft.set(text);

    const current = this.notes().find((note) => note.id === id);
    const others = this.notes().filter((note) => note.id !== id);
    const note: Note = {
      id,
      sectionId: current ? current.sectionId : this.sectionId(),
      text,
      updatedAt: Date.now(),
    };
    this.persist(text.trim() ? [note, ...others] : others);
  }

  remove(): void {
    if (this.draft().trim() && !confirm('Delete this note?')) return;
    this.persist(this.notes().filter((note) => note.id !== this.openId()));
    this.close();
  }

  title(note: Note): string {
    return note.text.trim().split('\n')[0];
  }

  preview(note: Note): string {
    return note.text.trim().split('\n').slice(1).join(' ').trim() || 'No additional text';
  }

  dateLabel(note: Note): string {
    return new Date(note.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  private load(courseId: number): Note[] {
    try {
      const saved = localStorage.getItem(`quick-notes-list:${courseId}`);
      if (saved) return JSON.parse(saved);

      // notes saved by the old version (one note per section)
      const old: Record<string, string> = JSON.parse(localStorage.getItem(`quick-notes:${courseId}`) ?? '{}');
      return Object.entries(old)
        .filter(([, text]) => text.trim())
        .map(([id, text]) => ({ id: `old-${id}`, sectionId: Number(id) || null, text, updatedAt: 0 }));
    } catch {
      return [];
    }
  }

  private persist(next: Note[]): void {
    this.notes.set(next);
    try {
      localStorage.setItem(`quick-notes-list:${this.courseId()}`, JSON.stringify(next));
      this.status.set('Saved');
    } catch {
      this.status.set('Could not save');
    }
  }
}