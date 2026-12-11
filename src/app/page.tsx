import { AppShell } from '@/components/layout/AppShell';

export default function HomePage() {
  return (
    <AppShell>
      <section className="rounded-[28px] p-6 sm:p-8 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] m3-surface-transition">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">ArcTune</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--md-sys-color-on-surface-variant)]">
          Pemutar musik Material You berbasis jalur resmi YouTube, bebas iklan UI dan gratis penuh.
        </p>
      </section>
    </AppShell>
  );
}
