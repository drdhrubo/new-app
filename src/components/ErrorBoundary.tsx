import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-xl px-6 py-16">
          <div className="rounded-xl border border-[#DC2626]/30 bg-white p-8 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#111315]">
              Something went wrong
            </h1>
            <p className="text-sm text-neutral-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[#111315] px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer"
            >
              Reload Gademeet
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
