import { Component, type ReactNode } from 'react';

/** Last-resort guard: shows a recovery screen instead of a blank page if rendering throws. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[LAST ONE] UI crash:', error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid h-full place-items-center bg-ink p-6 text-center">
        <div className="glass max-w-md rounded-lg p-6">
          <h1 className="font-display tracking-[0.2em] text-danger">SYSTEM FAULT</h1>
          <p className="mt-3 text-sm text-slate-300">Something went wrong. Your progress is saved locally. Reload to continue.</p>
          <pre className="mt-3 max-h-32 overflow-auto rounded bg-black/50 p-2 text-left text-xs text-red-200">{this.state.error.message}</pre>
          <button className="btn btn-primary mx-auto mt-4" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
