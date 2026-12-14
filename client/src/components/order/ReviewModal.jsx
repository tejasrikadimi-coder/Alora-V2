import { useEffect, useState } from "react";
import { AlertCircle, Loader2, ShieldCheck, Sparkles, Star, X } from "lucide-react";

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Loved it",
};

const MAX_COMMENT_LENGTH = 1000;

export default function ReviewModal({
  open,
  item,
  orderNumber,
  onClose,
  onSubmit,
  onAlreadyReviewed,
}) {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setRating(0);
    setHoveredRating(0);
    setComment("");
    setError("");
    setSubmitting(false);
  }, [open, item?.productId]);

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

  if (!open || !item) return null;

  const displayRating = hoveredRating || rating;
  const product = item.product || {};

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (rating < 1 || rating > 5) {
      setError("Please select a star rating from 1 to 5.");
      return;
    }

    const trimmedComment = comment.trim();
    if (trimmedComment.length > MAX_COMMENT_LENGTH) {
      setError(`Review comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        rating,
        ...(trimmedComment ? { comment: trimmedComment } : {}),
      };
      await onSubmit?.(item.productId, payload);
    } catch (err) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Could not submit your review. Please try again.";
      setError(msg);
      if (status === 409) {
        onAlreadyReviewed?.(item.productId);
      }
    } finally {
      setSubmitting(false);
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
        aria-labelledby="review-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-champagne bg-espresso px-6 py-5 text-ivory">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
              Rate &amp; Review
            </p>
            <h2 id="review-modal-title" className="mt-0.5 font-serif text-2xl font-semibold">
              Share Your Experience
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close review modal"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory/25 text-ivory/80 transition hover:border-gold hover:text-gold disabled:opacity-40"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-6">
          {/* Product preview */}
          <div className="flex items-center gap-4 rounded-2xl border border-champagne bg-white p-3.5">
            <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-champagne/70 bg-cream/60">
              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.name || "Jewelry piece"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-taupe">
                  <Sparkles className="size-5" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-xl font-semibold text-espresso">
                {product.name || "Alora Piece"}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-taupe">
                {orderNumber && <span>Order {orderNumber}</span>}
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                  <ShieldCheck className="size-3" />
                  Verified Buyer
                </span>
              </div>
            </div>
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

          {/* Star Selector */}
          <div className="mt-6 text-center">
            <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-taupe">
              Overall Rating *
            </span>

            <div
              className="mt-3 flex items-center justify-center gap-2"
              role="radiogroup"
              aria-label="Star rating"
              onMouseLeave={() => setHoveredRating(0)}
            >
              {[1, 2, 3, 4, 5].map((value) => {
                const filled = value <= displayRating;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={rating === value}
                    aria-label={`${value} ${value === 1 ? "star" : "stars"} - ${RATING_LABELS[value]}`}
                    onMouseEnter={() => setHoveredRating(value)}
                    onClick={() => {
                      setRating(value);
                      if (error) setError("");
                    }}
                    className="cursor-pointer rounded-full p-1 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-gold"
                  >
                    <Star
                      className={`size-9 transition ${
                        filled
                          ? "fill-gold text-gold"
                          : "fill-transparent text-champagne hover:text-gold/60"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <p className="mt-2 h-5 text-sm font-medium text-gold-dark">
              {displayRating ? `${displayRating}/5 - ${RATING_LABELS[displayRating]}` : "Tap a star to rate"}
            </p>
          </div>

          {/* Comment */}
          <div className="mt-5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="review-comment"
                className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Your Review <span className="font-normal normal-case">(optional)</span>
              </label>
              <span className="text-[11px] text-taupe">
                {comment.length}/{MAX_COMMENT_LENGTH}
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={4}
              maxLength={MAX_COMMENT_LENGTH}
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                if (error) setError("");
              }}
              placeholder="Share thoughts on craftsmanship, finish, packaging, or fit..."
              className="mt-1.5 w-full resize-none rounded-xl border border-champagne bg-white px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
            />
          </div>

          {/* Footer */}
          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-champagne pt-5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="cursor-pointer rounded-full border border-champagne bg-white px-6 py-2.5 text-sm font-medium text-espresso transition hover:border-espresso disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-7 py-2.5 text-sm font-semibold text-ivory transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Review"
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}