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
          background: "#fafbfd",
          color: "#1b2238",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: 24,
        }}
      >
        <div
          style={{
            maxWidth: 440,
            textAlign: "center",
            background: "#fff",
            border: "1px solid rgba(27,34,56,0.08)",
            borderRadius: 28,
            padding: 36,
          }}
        >
          <h1 style={{ fontSize: 26, margin: "0 0 10px" }}>Twinkle paused</h1>
          <p style={{ fontSize: 14, color: "#58627e", margin: "0 0 24px" }}>
            Please refresh to continue shopping. Your saved items stay in your browser.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              height: 44,
              padding: "0 24px",
              borderRadius: 999,
              border: 0,
              background: "#485b95",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
