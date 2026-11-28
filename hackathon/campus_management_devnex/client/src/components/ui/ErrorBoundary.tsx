import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * React class ErrorBoundary that catches unexpected render/lifecycle errors
 * and renders a safe dark-glass recovery screen.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught an unexpected error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center bg-background px-4 py-12 text-text">
          <div
            role="alert"
            className="glass w-full max-w-md rounded-2xl border border-danger/40 p-6 text-center shadow-2xl sm:p-8"
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-danger/40 bg-danger/15 text-danger">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>

            <h1 className="text-xl font-bold text-text">
              {this.props.fallbackTitle ?? 'Something went wrong'}
            </h1>
            <p className="mt-2 text-sm text-muted">
              An unexpected display error occurred. Reload the page or return home to continue.
            </p>

            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/40 bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-sm font-medium text-text transition hover:shadow-glow-cyan hover:brightness-110 sm:min-h-10"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reload</span>
              </button>

              <a
                href="/"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-panel-light px-4 py-2.5 text-sm font-medium text-text transition hover:border-primary/50 hover:shadow-glow-indigo sm:min-h-10"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Go home</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
