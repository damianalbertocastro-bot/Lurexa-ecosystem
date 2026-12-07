"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Lurexa Insight] Unhandled root error:", error.digest ?? error.message);
  }, [error]);

  return (
    <html lang="en" dir="ltr">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#f8fafc",
          color: "#0f172a",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <main
          id="main-content"
          tabIndex={-1}
          style={{
            width: "100%",
            maxWidth: "440px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "20px",
            padding: "32px",
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, fontSize: "12px", fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "#4338ca" }}>
            Lurexa Insight
          </p>
          <h1 style={{ margin: "12px 0 8px", fontSize: "22px", fontWeight: 800 }}>
            Something went wrong
          </h1>
          <p style={{ margin: "0 0 20px", fontSize: "14px", lineHeight: 1.6, color: "#475569" }}>
            An unexpected application error occurred. You can retry without losing your session.
          </p>
          {error.digest ? (
            <p style={{ margin: "0 0 20px", fontSize: "12px", color: "#64748b", fontFamily: "monospace" }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              minHeight: "44px",
              padding: "10px 20px",
              borderRadius: "12px",
              border: "none",
              background: "#4338ca",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
