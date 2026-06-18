import { Component, type ErrorInfo, type ReactNode } from "react";
import { ErrorScreen } from "./ErrorScreen";

interface State {
  error: Error | null;
  isChunkError: boolean;
}

const CHUNK_REGEX = /Loading chunk|Failed to fetch dynamically imported module|ChunkLoadError|Importing a module script failed/i;
const RELOAD_FLAG = "lov:chunk-reload-attempt";

export class RootErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, isChunkError: false };

  static getDerivedStateFromError(error: Error): State {
    return { error, isChunkError: CHUNK_REGEX.test(error?.message ?? "") };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error("[RootErrorBoundary]", error, info.componentStack);
  }

  componentDidMount() {
    // Clear the reload guard on successful mount.
    try { sessionStorage.removeItem(RELOAD_FLAG); } catch { /* noop */ }
  }

  private handleReset = () => {
    this.setState({ error: null, isChunkError: false });
  };

  private handleChunkReload = () => {
    try {
      if (sessionStorage.getItem(RELOAD_FLAG)) {
        // Already tried once — don't loop, just reset.
        this.handleReset();
        return;
      }
      sessionStorage.setItem(RELOAD_FLAG, "1");
    } catch { /* noop */ }
    window.location.reload();
  };

  render() {
    const { error, isChunkError } = this.state;
    if (!error) return this.props.children;

    if (isChunkError) {
      return (
        <ErrorScreen
          variant="chunk"
          error={error}
          onRetry={this.handleChunkReload}
          autoRetrySeconds={3}
        />
      );
    }
    return <ErrorScreen variant="500" error={error} onRetry={this.handleReset} />;
  }
}
