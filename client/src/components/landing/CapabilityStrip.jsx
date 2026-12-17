import { ArrowLeftRight, Layers, ShieldCheck, Table2 } from 'lucide-react';

const capabilities = [
  {
    icon: ArrowLeftRight,
    title: 'Cost comparison',
    body: 'Current spend against optimized spend, per line and in total.',
  },
  {
    icon: Layers,
    title: 'Lever attribution',
    body: 'Every saving is attributed to the lever that produced it.',
  },
  {
    icon: Table2,
    title: 'Model comparison table',
    body: 'Official token prices for the exact model IDs you select.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-safe sharing',
    body: 'Public links expose the estimate, never credentials or account data.',
  },
];

export function CapabilityStrip() {
  return (
    <section
      aria-labelledby="capabilities-heading"
      className="border-b border-border bg-card"
    >
      <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6 lg:pb-16">
        <h2 id="capabilities-heading" className="sr-only">
          Product capabilities
        </h2>

        <div className="grid gap-4 border-t border-border pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-lg border border-border bg-background p-4"
            >
              <span className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-primary">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
