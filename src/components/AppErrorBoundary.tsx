import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[100dvh] bg-surface-page text-on-surface flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-[24px] bg-surface border border-outline-variant p-6 flex flex-col items-center text-center gap-4 shadow-sm">
          <h1 className="font-headline text-xl font-bold text-on-surface">
            Something went wrong
          </h1>
          <p className="font-body text-sm leading-5 text-on-surface-variant">
            This screen ran into an unexpected problem. Reload the page to continue safely.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Reload app
          </button>
        </div>
      </div>
    );
  }
}
