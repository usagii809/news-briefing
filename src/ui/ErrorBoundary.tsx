import { Component, type ReactNode } from "react";

/** 화면을 그리다 오류가 나면 하얀 화면 대신 이걸 보여줘요. 홈 화면 앱은 새로고침 버튼이 없어서요 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="wrap" role="alert">
        <h1>화면을 열지 못했어요</h1>
        <p className="note">{this.state.error.message}</p>
        <button style={{ marginTop: 16 }} onClick={() => location.reload()}>다시 열기</button>
      </main>
    );
  }
}
