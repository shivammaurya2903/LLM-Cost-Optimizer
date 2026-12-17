import { AlertCircle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '../ui/alert.jsx';
import { Badge } from '../ui/badge.jsx';

/**
 * The only role="alert" surface in the intake/review flow: a summary of an
 * extraction or report-creation failure. Nothing is hidden or auto-retried.
 * @param {{
 *   title?: string,
 *   message?: string,
 *   code?: string|null,
 *   className?: string
 * }} props
 */
export default function ErrorSummary({
  title = 'Something went wrong',
  message = '',
  code = null,
  className = '',
}) {
  return (
    <Alert variant="destructive" role="alert" className={className}>
      <AlertCircle aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        <AlertTitle>{title}</AlertTitle>
        {message ? <AlertDescription>{message}</AlertDescription> : null}
        {code ? (
          <Badge variant="outline" className="font-mono text-[11px] font-normal tracking-normal">
            Error code: {code}
          </Badge>
        ) : null}
      </div>
    </Alert>
  );
}
