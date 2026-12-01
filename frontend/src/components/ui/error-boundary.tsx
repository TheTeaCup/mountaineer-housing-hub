import { Component, type ErrorInfo, type ReactNode } from "react";
import ErrorScreen from "./error-screen";

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Mountaineer Housing Hub encountered an error", error, info);
  }

  render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children;
  }
}
