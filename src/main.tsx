import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Brand, Button } from './ui/common'

class AppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    return this.state.failed ? (
      <main className="reading-width empty">
        <Brand />
        <h1>화면을 열지 못했어요</h1>
        <p>사용하던 카메라와 마이크를 닫았어요. 다시 열어 주세요.</p>
        <Button onClick={() => location.reload()}>다시 열기</Button>
      </main>
    ) : (
      this.props.children
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <AppBoundary>
    <App />
  </AppBoundary>,
)
