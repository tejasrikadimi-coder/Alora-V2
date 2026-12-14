import { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, Loader2, X } from "lucide-react";
import { formatCurrency } from "../../utils/currency.js";

const CANCEL_REASONS = [
  "Changed my mind",
  "Ordered by mistake",
  "Need to update shipping address",
  "Found a different piece I prefer",
  "Delivery timeline is too long",
  "Other",
];

const MAX_REASON_LENGTH = 300;

export default function CancelOrderModal({
  open,
  order,
  onClose,
  onConfirm,
  submitting = false,
}) {
  const [selectedReason, setSelectedReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelectedReason("");
    setCustomReason("");
    setError("");
  }, [open, order?.id]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) onClose?.();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, submitting, onClose]);

  if (!open || !order) return null;

  const isPaid = order.payment?.status === "PAID";
  const isCod = !order.payment || order.payment?.provider === "COD";
  const itemCount = (order.items || []).reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const trimmedCustom = customReason.trim();
    const finalReason =
      selectedReason === "Other"
        ? trimmedCustom
        : selectedReason
          ? trimmedCustom
            ? `${selectedReason} - ${trimmedCustom}`
            : selectedReason
          : trimmedCustom;

    if (finalReason.length > MAX_REASON_LENGTH) {
      setError(`Reason must be ${MAX_REASON_LENGTH} characters or fewer.`);
      return;
    }

    try {
      await onConfirm?.(finalReason);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not cancel this order. Please refresh and try again."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/65 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={() => {
        if (!submitting) onClose?.();
      }}
    >
      <section
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-champagne bg-ivory shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-order-title"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-champagne bg-espresso px-6 py-5 text-ivory">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
              <AlertTriangle className="size-4" />
            </span>
            <div>
              <h2 id="cancel-order-title" className="font-serif text-2xl font-semibold">
                Cancel Order
              </h2>
              <p className="text-xs text-ivory/70">{order.orderNumber}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close cancellation modal"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory/25 text-ivory/80 transition hover:border-gold hover:text-gold disabled:opacity-40"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-6">
          <div className="rounded-2xl border border-champagne bg-white p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-espresso">{order.orderNumber}</span>
              <span className="font-semibold text-espresso">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
            <p className="mt-1 text-xs text-taupe">
              {itemCount} {itemCount === 1 ? "item" : "items"} &middot; Status:{" "}
              <span className="font-medium text-espresso">{order.status}</span>
            </p>
          </div>

          {/* Refund & stock note */}
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-950">
            {isPaid ? (
              <span>
                Your items will be returned to stock immediately. Because this order was prepaid,
                a refund of <strong>{formatCurrency(order.totalAmount)}</strong> will be flagged
                for manual initiation by our team.
              </span>
            ) : isCod ? (
              <span>
                No payment was collected for this Cash on Delivery order. Cancelling will release
                your items back to stock right away.
              </span>
            ) : (
              <span>
                Your order will be marked as cancelled. No completed payment was found on this
                order.
              </span>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Reason Chips */}
          <div className="mt-5">
            <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
              Reason <span className="font-normal normal-case">(optional)</span>
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {CANCEL_REASONS.map((reason) => {
                const active = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() =>
                      setSelectedReason((prev) => (prev === reason ? "" : reason))
                    }
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-espresso bg-espresso text-ivory"
                        : "border-champagne bg-white text-espresso hover:border-gold-dark"
                    }`}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Additional note */}
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <label
                htmlFor="cancel-custom-reason"
                className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Additional Details
              </label>
              <span className="text-[11px] text-taupe">
                {customReason.length}/{MAX_REASON_LENGTH}
              </span>
            </div>
            <textarea
              id="cancel-custom-reason"
              rows={3}
              maxLength={MAX_REASON_LENGTH}
              value={customReason}
              onChange={(event) => {
                setCustomReason(event.target.value);
                if (error) setError("");
              }}
              placeholder="Tell us briefly why you are cancelling (optional)..."
              className="mt-1.5 w-full resize-none rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
            />
          </div>

          <p className="mt-3 text-[11px] text-taupe">
            This action cannot be undone. Once cancelled, you can reorder anytime from our
            collections.
          </p>

          {/* Footer */}
          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-champagne pt-5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="cursor-pointer rounded-full border border-champagne bg-white px-6 py-2.5 text-sm font-medium text-espresso transition hover:border-espresso disabled:opacity-50"
            >
              Keep Order
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-rose-700 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                "Confirm Cancellation"
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}