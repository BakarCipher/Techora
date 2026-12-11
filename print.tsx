"use client";
export function PrintInvoice() {
  return (
    <button
      className="button outline print-button"
      onClick={() => window.print()}
    >
      Print invoice ↓
    </button>
  );
}
