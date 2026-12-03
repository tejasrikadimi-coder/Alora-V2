import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return <p className="mx-auto max-w-3xl p-8">Something went wrong. Please refresh the page.</p>;
    }
    return this.props.children;
  }
}