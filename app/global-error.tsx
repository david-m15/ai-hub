"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <main className="server-status-page">
          <div className="server-status-card" role="alert">
            <div className="server-status-orb" aria-hidden="true">!</div>
            <p className="server-status-kicker">AI.com</p>
            <h1>AI.com is temporarily unavailable</h1>
            <p>The server is currently off. Email <a href="mailto:dmac2025@outlook.com">dmac2025@outlook.com</a> to turn it on.</p>
            <button type="button" onClick={() => reset()}>Try again</button>
          </div>
        </main>
      </body>
    </html>
  );
}
