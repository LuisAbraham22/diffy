import { Component, type ReactNode, type ErrorInfo } from "react";
import { createElement } from "@opentui/react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundaryImpl extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("Diffy error:", error);
    console.error("Component stack:", errorInfo.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Use createElement directly to avoid JSX type issues
      return createElement(
        "box",
        { flexDirection: "column", padding: 2 },
        createElement("text", null, createElement("span", { fg: "#FF8080" }, "An error occurred")),
        createElement("box", { height: 1 }),
        createElement("text", null, createElement("span", { fg: "#A0A0A0" }, this.state.error?.message ?? "Unknown error")),
        createElement("box", { height: 1 }),
        createElement("text", null, createElement("span", { fg: "#505050" }, "Press Ctrl+C to exit"))
      );
    }

    return this.props.children;
  }
}

export { ErrorBoundaryImpl as ErrorBoundary };
