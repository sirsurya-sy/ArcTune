import { AppShell } from '@/components/layout/AppShell';

export default function LibraryPage() {
  return (
    <AppShell>
      <section className="rounded-[28px] p-6 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
        <h1 className="text-2xl font-bold tracking-tight">Library Lokal</h1>
        <p className="mt-2 text-sm text-[var(--md-sys-color-on-surface-variant)]">
          Daftar lagu favorit dan playlist lokal akan tersedia di Phase 4.
        </p>
      </section>
    </AppShell>
  );
}
