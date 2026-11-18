import { Component } from "react";

// Shows the error on screen instead of a blank white page.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ maxWidth: 640, margin: "80px auto", padding: 24, fontFamily: "sans-serif" }}>
        <h2>Something went wrong</h2>
        <pre style={{ whiteSpace: "pre-wrap", background: "#fee", padding: 12, borderRadius: 8 }}>
          {String(this.state.error?.stack || this.state.error)}
        </pre>
        <button onClick={() => { localStorage.clear(); location.href = "/"; }}>
          Clear saved login data and reload
        </button>
      </div>
    );
  }
}
