import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Top-level error boundary (P1). Renders a safe fallback instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled render error', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <main className="state-box" role="alert">
            <p>Something went wrong.</p>
            <button type="button" className="button" onClick={() => this.setState({ hasError: false })}>
              Retry
            </button>
          </main>
        )
      );
    }

    return this.props.children;
  }
}
