import { Location } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

type UnlockMethod = 'date' | 'days' | null;

interface Learner {
  id: number;
  name: string;
  email: string;
}

interface DripForm {
  method: UnlockMethod;
  date: string; // DD/MM/YYYY
  time: string; // HH:MM (24 hr)
  unlockDays: string;
  subject: string;
  description: string;
  learnerIds: number[];
  accessDays: string;
}

type ErrorKey = 'method' | 'date' | 'time' | 'unlockDays' | 'subject' | 'description' | 'accessDays';

const DEFAULT_FORM: DripForm = {
  method: 'date', // Story: "Unlock On Date" is ON by default
  date: '',
  time: '',
  unlockDays: '',
  subject: 'New Course Module Unlocked: Drip Schedule Notification',
  description:
    'Hello, your next module is now scheduled and will be available shortly. Please log in to your Vativahub LMS dashboard to continue learning.',
  learnerIds: [],
  accessDays: '',
};

@Component({
  selector: 'app-drip-scheduling',
  imports: [],
  templateUrl: './drip-scheduling.html',
  styleUrl: './drip-scheduling.css',
  host: { '(window:beforeunload)': 'onBeforeUnload($event)' },
})
export class DripScheduling {
  private readonly location = inject(Location);

  // TODO: replace with API data
  readonly learners: Learner[] = [
    { id: 1, name: 'Aarav Menon', email: 'aarav.menon@example.com' },
    { id: 2, name: 'Divya Krishnan', email: 'divya.krishnan@example.com' },
    { id: 3, name: 'Karthik Raja', email: 'karthik.raja@example.com' },
    { id: 4, name: 'Priya Sharma', email: 'priya.sharma@example.com' },
  ];

  readonly form = signal<DripForm>({ ...DEFAULT_FORM });
  private readonly saved = signal<DripForm>({ ...DEFAULT_FORM });

  readonly errors = signal<Partial<Record<ErrorKey, string>>>({});
  readonly dropdownOpen = signal(false);
  readonly saving = signal(false);
  readonly saveError = signal('');
  readonly saveSuccess = signal(false);

  readonly selectedLearners = computed(() =>
    this.learners.filter((l) => this.form().learnerIds.includes(l.id)),
  );

  readonly isDirty = computed(
    () => JSON.stringify(this.form()) !== JSON.stringify(this.saved()),
  );

  update<K extends keyof DripForm>(key: K, value: DripForm[K]): void {
    this.form.update((f) => ({ ...f, [key]: value }));
    this.errors.update((e) => ({ ...e, [key]: undefined }));
    this.saveSuccess.set(false);
    this.saveError.set('');
  }

  toggleMethod(method: 'date' | 'days'): void {
    this.update('method', this.form().method === method ? null : method);
    this.errors.set({});
    this.dropdownOpen.set(false);
  }

  // ---------- Date ----------
  onDateTyped(input: HTMLInputElement): void {
    const d = input.value.replace(/\D/g, '').slice(0, 8);
    const formatted = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
    input.value = formatted;
    this.update('date', formatted);
  }

  onDatePicked(iso: string): void {
    this.update('date', iso ? iso.split('-').reverse().join('/') : '');
  }

  openPicker(picker: HTMLInputElement): void {
    picker.value = this.toIso(this.form().date);
    picker.showPicker();
  }

  private toIso(value: string): string {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (!match) return '';
    const [, dd, mm, yyyy] = match;
    const date = new Date(+yyyy, +mm - 1, +dd);
    const valid =
      date.getFullYear() === +yyyy && date.getMonth() === +mm - 1 && date.getDate() === +dd;
    return valid ? `${yyyy}-${mm}-${dd}` : '';
  }

  // ---------- Learners ----------
  toggleLearner(id: number): void {
    const ids = this.form().learnerIds;
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    this.update('learnerIds', next);
    if (!next.length) this.update('accessDays', '');
  }

  // ---------- Save / Cancel ----------
  private isPositiveWhole(value: string): boolean {
    return /^\d+$/.test(value) && Number(value) >= 1;
  }

  private validate(): boolean {
    const f = this.form();
    const e: Partial<Record<ErrorKey, string>> = {};

    if (!f.method) e.method = 'Please select an unlock method.';
    if (f.method === 'date') {
      if (!this.toIso(f.date)) e.date = 'Please select a valid unlock date.';
      if (!f.time) e.time = 'Please select a valid unlock time.';
    }
    if (f.method === 'days') {
      if (!this.isPositiveWhole(f.unlockDays)) e.unlockDays = 'Please enter a valid number of days.';
      // optional field, checked only when filled
      if (f.accessDays && !this.isPositiveWhole(f.accessDays)) {
        e.accessDays = 'Please enter a valid number of days.';
      }
    }
    if (!f.subject.trim()) e.subject = 'Email subject is required.';
    if (!f.description.trim()) e.description = 'Email description is required.';

    this.errors.set(e);
    return Object.keys(e).length === 0;
  }

  async save(): Promise<void> {
    if (this.saving() || !this.validate()) return; // blocks duplicate clicks

    this.saveError.set('');
    this.saveSuccess.set(false);

    if (!navigator.onLine) {
      this.saveError.set('No internet connection. Your changes are not saved.');
      return;
    }

    this.saving.set(true);
    const snapshot = { ...this.form() };
    try {
      await this.persist(this.buildPayload(snapshot));
      this.saved.set(snapshot);
      this.saveSuccess.set(true);
    } catch {
      this.saveError.set('Unable to save the Drip Scheduling settings. Please try again.');
    } finally {
      this.saving.set(false);
    }
  }

  private buildPayload(f: DripForm) {
    const email = { subject: f.subject.trim(), description: f.description.trim() };
    return f.method === 'date'
      ? { method: f.method, date: this.toIso(f.date), time: f.time, ...email }
      : {
          method: f.method,
          unlockDays: Number(f.unlockDays),
          learnerIds: f.learnerIds,
          accessDays: f.accessDays ? Number(f.accessDays) : null,
          ...email,
        };
  }

  // TODO: replace with the real API call. Nothing is saved to a server yet.
  private persist(payload: object): Promise<void> {
    console.log('Drip scheduling payload', payload);
    return new Promise((resolve) => setTimeout(resolve, 600));
  }

  /** Used by Cancel, Back (via route guard) and any other navigation. */
  canDeactivate(): boolean {
    if (!this.isDirty()) return true;
    const discard = window.confirm('You have unsaved changes. Discard them?');
    if (discard) {
      this.form.set({ ...this.saved() });
      this.errors.set({});
    }
    return discard;
  }

  goBack(): void {
    if (this.canDeactivate()) this.location.back();
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.isDirty()) event.preventDefault();
  }
}

export const dripSchedulingGuard: CanDeactivateFn<DripScheduling> = (component) =>
  component.canDeactivate();