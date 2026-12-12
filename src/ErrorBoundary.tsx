import { Component, type ErrorInfo, type ReactNode } from 'react'

 type Props = { children: ReactNode }
 type State = { hasError: boolean }

 export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('TysonMusic rendering error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#080d18', color: '#f4f7fb', fontFamily: 'system-ui, sans-serif' }}>
        <section style={{ maxWidth: 460, textAlign: 'center', padding: 32, border: '1px solid #29415a', borderRadius: 20, background: '#0e1728' }}>
          <div style={{ color: '#8be0d6', fontSize: 13, letterSpacing: 3, fontWeight: 800 }}>TYSONMUSIC</div>
          <h1 style={{ fontSize: 26, margin: '16px 0 8px' }}>Something went wrong</h1>
          <p style={{ color: '#a9b8cc', lineHeight: 1.7 }}>The app hit an unexpected error. Reload the page to try again. If this keeps happening, share the browser console error with support.</p>
          <button onClick={() => window.location.reload()} style={{ border: 0, borderRadius: 999, padding: '12px 20px', background: '#5bc0be', color: '#081421', fontWeight: 800, cursor: 'pointer' }}>Reload TysonMusic</button>
        </section>
      </main>
    }
    return this.props.children
  }
}
