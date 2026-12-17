import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';

import { LogoMark } from '../components/brand/logo.jsx';
import { Button } from '../components/ui/button.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <LogoMark className="size-10" />
      <p className="mt-6 font-mono text-xs tracking-[0.18em] text-muted-foreground uppercase">
        404 — off course
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
        This page does not exist.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        The link may be mistyped, or the analysis it pointed to was never created. Public report
        links are unguessable and look like <code className="font-mono text-xs">/share/…</code>.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
        <Button asChild>
          <Link to="/app">
            <Home aria-hidden="true" />
            Open workspace
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/">
            <Compass aria-hidden="true" />
            Back to landing
          </Link>
        </Button>
      </div>
    </div>
  );
}
