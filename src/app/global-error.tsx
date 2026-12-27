"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: 24,
        }}
        className="tw-ge-body"
      >
        <style>{`
          .tw-ge-body { background: #fafbfd; color: #1b2238; }
          .tw-ge-card { background: #ffffff; border: 1px solid rgba(27,34,56,0.08); }
          .tw-ge-copy { color: #58627e; }
          .tw-ge-btn-primary { background: #485b95; color: #ffffff; }
          .tw-ge-btn-secondary { background: #eef1f8; color: #1b2238; }
          @media (prefers-color-scheme: dark) {
            .tw-ge-body { background: #0e1220; color: #f0f3fb; }
            .tw-ge-card { background: #151b2e; border-color: rgba(240,243,251,0.12); }
            .tw-ge-copy { color: #a7b1cb; }
            .tw-ge-btn-primary { background: #8fa4dc; color: #0e1220; }
            .tw-ge-btn-secondary { background: #1f2742; color: #f0f3fb; }
          }
        `}</style>
        <div
          className="tw-ge-card"
          style={{
            maxWidth: 440,
            textAlign: "center",
            borderRadius: 28,
            padding: 36,
          }}
        >
          <h1 style={{ fontSize: 26, margin: "0 0 10px" }}>Twinkle paused</h1>
          <p className="tw-ge-copy" style={{ fontSize: 14, margin: "0 0 24px" }}>
            Please refresh to continue shopping. Your saved items stay in your browser.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={reset}
              className="tw-ge-btn-primary"
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 999,
                border: 0,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/shop"
              className="tw-ge-btn-secondary"
              style={{
                height: 44,
                padding: "0 22px",
                borderRadius: 999,
                fontWeight: 600,
                fontSize: 14,
                display: "inline-flex",
                alignItems: "center",
                textDecoration: "none",
              }}
            >
              Open shop
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
