import { Component } from 'react';

import { AlertTriangle } from 'lucide-react';

import { Button } from '../ui/button.jsx';

/**
 * Last-resort boundary: keeps a render failure from blanking the app. The user
 * gets a reload action; details stay in the console for developers.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('TokenPilot render error', error, info?.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-card">
          <div className="flex size-10 items-center justify-center rounded-lg bg-warning-soft">
            <AlertTriangle aria-hidden="true" className="size-5 text-warning" />
          </div>
          <h1 className="mt-4 text-lg font-semibold tracking-tight">Something went wrong</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The page could not be rendered. Reloading usually fixes it; your saved drafts stay in
            this browser.
          </p>
          <Button className="mt-5" onClick={() => window.location.reload()}>
            Reload TokenPilot
          </Button>
        </div>
      </div>
    );
  }
}
