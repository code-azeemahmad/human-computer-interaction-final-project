import { Component, type ReactNode } from 'react'

/** If a screen crashes, show a way out instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <main className="mx-auto max-w-[1200px] px-4 py-8">
        <h1 className="mb-4 text-title">This page stopped working</h1>
        <p>
          Your cart is saved.{' '}
          <a href="/" className="text-gentian underline underline-offset-4">
            Go back to the shop
          </a>
        </p>
      </main>
    )
  }
}
