import { Badge } from '../ui/badge.jsx';

/**
 * Visible marker for a required field the extraction left blank. The field is
 * never pre-filled; only an explicit user edit can give it a value.
 */
export default function NeedsInputBadge() {
  return (
    <Badge
      variant="warning"
      title="The extraction did not provide this value. Enter your own; nothing is filled in automatically."
      aria-label="Needs your input. The extraction did not provide this value; nothing is filled in automatically."
      className="font-medium"
    >
      Needs your input
    </Badge>
  );
}
