import { Component, type ReactNode } from 'react';

/** Catches WebGL and asset loading errors so they don't take the whole app down. */
export class WorldGuard extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
