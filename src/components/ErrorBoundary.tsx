import { Component, type CSSProperties, type ErrorInfo, type ReactNode } from "react";
import { reportClientError } from "@/lib/telemetry";

/**
 * Last-resort boundary around the whole app.
 *
 * Before this existed, any uncaught render error unmounted the entire tree and
 * left the user on a blank white page with no message and no record: React 18
 * tears the tree down and nothing was logged anywhere. This turns that into a
 * readable screen, a report to /api/client-error, and a way back.
 *
 * Deliberately dependency-free: no router, no theme provider, no UI kit — the
 * boundary has to render when the app around it is broken. Inline styles are
 * used for the same reason (they cannot fail to load).
 */

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

const shellStyle: CSSProperties = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  background: "#0b0d17",
  color: "#e8eaf2",
  fontFamily:
    "Geist, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
};

const cardStyle: CSSProperties = {
  maxWidth: "520px",
  width: "100%",
  border: "1px solid rgba(232,234,242,0.14)",
  borderRadius: "14px",
  padding: "28px",
  background: "rgba(255,255,255,0.03)",
};

const primaryButtonStyle: CSSProperties = {
  font: "inherit",
  fontSize: "14px",
  fontWeight: 600,
  padding: "10px 16px",
  borderRadius: "9px",
  border: "1px solid transparent",
  background: "#7c8cff",
  color: "#0b0d17",
  cursor: "pointer",
};

const secondaryButtonStyle: CSSProperties = {
  ...primaryButtonStyle,
  background: "transparent",
  color: "#e8eaf2",
  border: "1px solid rgba(232,234,242,0.24)",
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportClientError(error, { componentStack: info.componentStack });
  }

  private handleRetry = (): void => {
    // Clearing the error re-renders the tree; if the fault is transient the app
    // recovers without losing the SPA session.
    this.setState({ error: null });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div style={shellStyle} role="alert">
        <div style={cardStyle}>
          <h1 style={{ margin: "0 0 8px", fontSize: "20px", lineHeight: 1.3 }}>
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 4px", fontSize: "14px", lineHeight: 1.6, opacity: 0.82 }}>
            This screen hit an unexpected error and stopped rather than showing you
            partial data. Your portfolio is stored in the cloud and was not affected.
          </p>
          <p style={{ margin: "0 0 20px", fontSize: "13px", lineHeight: 1.6, opacity: 0.6 }}>
            The error has been reported automatically. Reloading fixes most cases.
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" style={primaryButtonStyle} onClick={this.handleReload}>
              Reload the app
            </button>
            <button type="button" style={secondaryButtonStyle} onClick={this.handleRetry}>
              Try again without reloading
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
