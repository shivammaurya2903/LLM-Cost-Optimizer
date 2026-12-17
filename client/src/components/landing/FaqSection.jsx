import { ChevronDown } from 'lucide-react';

import { SectionHeading } from './SectionHeading.jsx';

const faqs = [
  {
    question: 'Do I need to connect my provider account?',
    answer:
      'No. Workload profile only; prices are documented snapshots.',
  },
  {
    question: 'Does TokenPilot change my production traffic?',
    answer: 'No. Analysis and recommendations only.',
  },
  {
    question: 'Are the savings guaranteed?',
    answer:
      'No. Estimates depend on inputs, snapshot prices, and modeling assumptions. Meterline 20% is an assignment assumption.',
  },
  {
    question: 'Where do the prices come from?',
    answer:
      'Official provider pages checked 2026-12-16, with source URLs; each report stores its snapshot.',
  },
  {
    question: 'How accurate is the plain-English intake?',
    answer:
      'It extracts structure, never invents usage figures; missing values are flagged for review; manual entry always available.',
  },
];

export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-24">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <SectionHeading id="faq-heading" eyebrow="Questions" title="Straight answers." />

        <div className="mt-8 max-w-3xl divide-y divide-border border-y border-border">
          {faqs.map((faq) => (
            <details key={faq.question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="max-w-2xl pb-4 text-sm leading-6 text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
