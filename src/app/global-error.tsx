"use client";

const action = { display: "inline-block", minHeight: 44, padding: "0 20px", border: "1px solid GrayText", borderRadius: 12, background: "none", color: "inherit", font: "inherit", fontSize: 14, fontWeight: 700, lineHeight: "42px", textDecoration: "none", cursor: "pointer" } as const;

/** When the frame around every page fails. It brings its own looks, as nothing of the site is there. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="ko" style={{ colorScheme: "light dark" }}>
      <body style={{ display: "grid", minHeight: "100vh", margin: 0, placeItems: "center", fontFamily: "system-ui, sans-serif", wordBreak: "keep-all" }}>
        <title>페이지를 열 수 없어요 | 듀잇</title>
        <main style={{ maxWidth: 480, padding: 20 }}>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-.02em" }}>지금은 듀잇을 열 수 없어요</h1>
          <p style={{ margin: "12px 0 28px", lineHeight: 1.75 }}>잠시 뒤 다시 시도해 주세요. 계속 열리지 않으면 서비스 상태를 확인해 보세요.</p>
          <button type="button" onClick={retry} style={action}>다시 시도</button>{" "}
          <a href="https://status.dutyit.net/" style={action}>서비스 상태 보기</a>
        </main>
      </body>
    </html>
  );
}
