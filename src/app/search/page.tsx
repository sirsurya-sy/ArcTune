import { AppShell } from '@/components/layout/AppShell';

export default function SearchPage() {
  return (
    <AppShell>
      <section className="rounded-[28px] p-6 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]">
        <h1 className="text-2xl font-bold tracking-tight">Cari Musik atau Tempel URL YouTube</h1>
        <p className="mt-2 text-sm text-[var(--md-sys-color-on-surface-variant)]">
          Fitur pencarian YouTube & impor tautan akan dihubungkan di Phase 2.
        </p>
      </section>
    </AppShell>
  );
}
