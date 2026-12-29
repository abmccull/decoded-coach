"use client";

export function RetryButton() {
  return (
    <button className="button secondary" type="button" onClick={() => window.location.reload()}>
      Retry
    </button>
  );
}
