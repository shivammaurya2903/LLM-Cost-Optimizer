import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Printer } from 'lucide-react';

import { Button } from '../ui/button.jsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '../ui/dialog.jsx';
import { Input } from '../ui/input.jsx';
import { interactiveReportUrl, serverReportUrl } from '../../lib/reportLinks.js';

/**
 * Share sheet for the public snapshot: copy the link, open it, or print.
 *
 * @param {{ open: boolean, onOpenChange: (open: boolean) => void, publicId: string }} props
 */
export default function ShareDialog({ open, onOpenChange, publicId }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const inputRef = useRef(null);

  const publicUrl = serverReportUrl(publicId);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setCopyFailed(false);
    }
  }, [open, publicUrl]);

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable.');
      }
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Share this report</DialogTitle>
        <DialogDescription>
          The share link opens a server-rendered snapshot with Open Graph/Twitter preview
          metadata. It includes totals, lever contributions and assumptions, and never includes
          your email, company, prompts or internal identifiers.
        </DialogDescription>

        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              ref={inputRef}
              readOnly
              value={publicUrl}
              aria-label="Public report URL"
              onFocus={(event) => event.target.select()}
              className="font-mono text-xs"
            />
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>

          {copyFailed ? (
            <p role="alert" className="text-xs leading-5 text-muted-foreground">
              Couldn&apos;t copy automatically — the link is selected; press Ctrl/Cmd+C.
            </p>
          ) : (
            <p role="status" className="min-h-4 text-xs leading-5 text-subtle-foreground">
              {copied ? 'Public link copied to the clipboard.' : 'Anyone with this link can read the snapshot.'}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Open public report
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
            <a
              href={interactiveReportUrl(publicId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
            >
              Interactive report
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              onOpenChange(false);
              window.setTimeout(() => window.print(), 0);
            }}
          >
            <Printer className="size-4" aria-hidden="true" />
            Print / Save as PDF
          </Button>
          <Button asChild className="w-full sm:w-auto">
            <Link to={`/share/${publicId}`}>Open public page</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
