import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readableMessage = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readableMessage) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && typeof parsed.error === 'string') {
        readableMessage = parsed.error.includes('Quota exceeded')
          ? 'Daily Firestore quota exceeded. Usage resets at midnight Pacific.'
          : `Cloud sync issue (${parsed.operationType || 'operation'}): ${parsed.error}`;
      }
    } catch {
      // Plain non-JSON error message
    }
    return {
      hasError: true,
      message: readableMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ProInspect UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F3EE] text-[#142F38] flex items-center justify-center p-6">
          <div
            role="alert"
            aria-live="assertive"
            className="max-w-lg w-full bg-white border border-[#DCE5DF] rounded-[3px] p-6 sm:p-8 space-y-4 shadow-sm"
          >
            <p className="pi-eyebrow text-[#147B79]">PROINSPECT RECOVERY</p>
            <h1 className="pi-h3 text-[#142F38]">Something went wrong</h1>
            <p className="text-sm text-[#4A6067] leading-relaxed">{this.state.message}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#086E71] hover:bg-[#102E35] rounded-lg transition-colors cursor-pointer"
              >
                Reload Workspace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
