"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="wrap section empty">
      <h1>Something needs a quick reset.</h1>
      <p>
        We couldn’t complete that request. Please check your connection and try
        again.
      </p>
      <button className="button primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
