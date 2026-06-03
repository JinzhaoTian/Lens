import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/// Catches rendering errors in the component tree and shows a fallback UI.
/// Pattern adapted from React docs — prevents white-screen crashes.
export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-bg-primary">
          <div className="text-center max-w-lg p-8">
            <p className="text-4xl mb-4">⚠️</p>
            <p className="text-lg text-text-primary mb-2">
              Something went wrong
            </p>
            <p className="text-sm text-text-secondary mb-4">
              {this.state.error?.message || "An unexpected error occurred"}
            </p>
            <button
              className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
            >
              Reload App
            </button>
            <details className="mt-4 text-left text-xs text-text-secondary">
              <summary className="cursor-pointer">Error details</summary>
              <pre className="mt-2 p-2 bg-surface rounded overflow-auto max-h-40">
                {this.state.error?.stack || "No stack trace"}
              </pre>
            </details>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
