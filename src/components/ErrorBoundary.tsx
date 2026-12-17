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
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#eef6f0] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-[0_10px_30px_rgba(10,92,22,0.14)] border border-[#cfe3d5] max-w-md w-full p-6 space-y-4 text-center">
            <h1 className="m-0 text-lg font-bold text-[#0a5c16]">
              Workshop Dashboard Error
            </h1>
            <p className="m-0 text-sm text-[#506357] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-semibold cursor-pointer bg-[#108820] hover:bg-[#0a5c16] text-white px-5 py-2.5 rounded-lg border-0 transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
