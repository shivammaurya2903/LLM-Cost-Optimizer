/**
 * Visible marker for a required field the extraction left blank. The field is
 * never pre-filled; only an explicit user edit can give it a value.
 */
export default function NeedsInputBadge() {
  return (
    <span
      title="The extraction did not provide this value. Enter your own; nothing is filled in automatically."
      className="inline-flex items-center rounded-full border border-amber-300/30 bg-amber-300/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-amber-100"
    >
      <span>Needs your input</span>
    </span>
  );
}
