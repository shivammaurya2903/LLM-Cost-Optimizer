export function SectionEyebrow({ children }) {
  return (
    <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-primary uppercase">
      {children}
    </p>
  );
}

export function SectionHeading({ id, eyebrow, title, intro = '', className = '' }) {
  return (
    <div className={`max-w-2xl ${className}`}>
      {eyebrow ? <SectionEyebrow>{eyebrow}</SectionEyebrow> : null}
      <h2
        id={id}
        className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
      >
        {title}
      </h2>
      {intro ? (
        <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">{intro}</p>
      ) : null}
    </div>
  );
}
