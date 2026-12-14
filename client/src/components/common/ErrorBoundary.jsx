import { Component } from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

function arraysEqual(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
    this.handleReset = this.handleReset.bind(this);
    this.handleReload = this.handleReload.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error("ErrorBoundary caught an error:", error, errorInfo);
    }
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.hasError &&
      Array.isArray(this.props.resetKeys) &&
      !arraysEqual(prevProps.resetKeys, this.props.resetKeys)
    ) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleReset() {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  }

  handleReload() {
    window.location.href = "/";
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isSection = this.props.variant === "section";
    const title =
      this.props.title ||
      (isSection ? "This section ran into a problem" : "Something went wrong");
    const description =
      this.props.description ||
      "We hit an unexpected issue while rendering this page. You can retry without losing your account session or return to the storefront.";

    return (
      <div
        role="alert"
        className={
          isSection
            ? "mx-auto my-12 max-w-2xl px-6"
            : "flex min-h-screen items-center justify-center bg-ivory px-6 py-16 text-espresso"
        }
      >
        <section className="w-full max-w-xl rounded-3xl border border-champagne bg-white p-8 text-center shadow-xs sm:p-10">
          <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-gold-dark">
            <AlertTriangle className="size-6" />
          </span>

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
            Unexpected Error
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-espresso sm:text-4xl">
            {title}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-taupe">
            {description}
          </p>

          {import.meta.env.DEV && this.state.error?.message && (
            <pre className="mt-5 max-h-36 overflow-auto rounded-xl border border-champagne bg-cream/70 p-3 text-left font-mono text-xs text-espresso/85">
              {this.state.error.message}
            </pre>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-semibold text-ivory transition hover:bg-espresso/90"
            >
              <RotateCcw className="size-4" />
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-champagne bg-ivory px-6 py-2.5 text-sm font-medium text-espresso transition hover:border-gold-dark hover:text-gold-dark"
            >
              <Home className="size-4" />
              Back to Home
            </button>
          </div>
        </section>
      </div>
    );
  }
}