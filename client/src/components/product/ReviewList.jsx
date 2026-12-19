import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  MessageSquare,
  ShieldCheck,
  Star,
} from "lucide-react";
import { submitProductReview } from "../../api/productApi.js";

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Loved it",
};

function formatReviewDate(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function StarRow({ rating = 0, size = "sm" }) {
  const cls = size === "lg" ? "h-5 w-5" : "h-4 w-4";
  const rounded = Math.round(Number(rating) || 0);

  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${cls} ${
            star <= rounded ? "fill-gold text-gold" : "text-champagne"
          }`}
        />
      ))}
    </div>
  );
}

export default function ReviewList({
  reviews = [],
  averageRating = 0,
  reviewCount = 0,
  productId = null,
  isAuthenticated = false,
  currentUserId = null,
  currentUserName = "",
  onReviewSubmitted = null,
}) {
  const location = useLocation();
  const [selectedRating, setSelectedRating] = useState(5);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const totalReviews = reviewCount || reviews.length;

  const computedAverage = useMemo(() => {
    if (reviews.length > 0) {
      const sum = reviews.reduce((acc, item) => acc + Number(item.rating || 0), 0);
      return Number((sum / reviews.length).toFixed(1));
    }
    return Number(averageRating || 0);
  }, [reviews, averageRating]);

  const distribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const review of reviews) {
      const value = Math.min(5, Math.max(1, Math.round(Number(review.rating || 0))));
      if (value >= 1 && value <= 5) counts[value] += 1;
    }
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      percent: totalReviews > 0 ? Math.round((counts[stars] / totalReviews) * 100) : 0,
    }));
  }, [reviews, totalReviews]);

  const hasAlreadyReviewed = useMemo(() => {
    if (!currentUserId) return false;
    return reviews.some(
      (review) => review.userId === currentUserId || review.user?.id === currentUserId
    );
  }, [reviews, currentUserId]);

  const activeStarLabel = RATING_LABELS[hoveredRating || selectedRating] || "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!productId) return;

    setError("");
    setSuccessMsg("");

    const trimmedComment = comment.trim();
    if (selectedRating < 1 || selectedRating > 5) {
      setError("Please select a star rating between 1 and 5.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitProductReview(productId, {
        rating: selectedRating,
        comment: trimmedComment || undefined,
      });

      const created = response?.data?.data?.review || response?.data?.review;
      const normalizedReview = {
        ...created,
        rating: created?.rating ?? selectedRating,
        comment: created?.comment ?? (trimmedComment || null),
        isVerifiedPurchase: true,
        user: created?.user || {
          id: currentUserId,
          name: currentUserName || "Verified Buyer",
        },
      };

      setComment("");
      setSelectedRating(5);
      setSuccessMsg("Thank you. Your verified review has been published.");
      onReviewSubmitted?.(normalizedReview);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Could not submit your review right now. Please try again.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Row: Rating Summary + Write a Review Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Rating Summary */}
        <div className="rounded-3xl border border-champagne bg-white p-6 sm:p-7 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark">
            Customer Ratings
          </p>

          <div className="mt-4 flex items-center gap-5">
            <div>
              <p className="font-serif text-5xl font-semibold leading-none text-espresso">
                {totalReviews > 0 ? computedAverage.toFixed(1) : "—"}
              </p>
              <div className="mt-2">
                <StarRow rating={computedAverage} size="sm" />
              </div>
              <p className="mt-1.5 text-xs text-taupe">
                {totalReviews === 0
                  ? "No ratings yet"
                  : `${totalReviews} ${totalReviews === 1 ? "review" : "reviews"}`}
              </p>
            </div>

            <div className="flex-1 space-y-2">
              {distribution.map((row) => (
                <div key={row.stars} className="flex items-center gap-2 text-xs text-taupe">
                  <span className="w-6 shrink-0 font-medium text-espresso">{row.stars}★</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream">
                    <div
                      className="h-full rounded-full bg-gold transition-all duration-300"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                  <span className="w-7 shrink-0 text-right">{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-champagne bg-ivory px-4 py-3 text-xs leading-relaxed text-taupe">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
            <span>
              Reviews are restricted to customers with a delivered order containing this piece.
            </span>
          </div>
        </div>

        {/* Review Submission Panel */}
        <div className="rounded-3xl border border-champagne bg-cream/65 p-6 sm:p-7 lg:col-span-7">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-gold-dark" />
            <h3 className="font-serif text-2xl font-semibold text-espresso">
              Share Your Experience
            </h3>
          </div>

          {!isAuthenticated ? (
            <div className="mt-5 rounded-2xl border border-champagne bg-white p-5">
              <p className="text-sm leading-relaxed text-taupe">
                Sign in with the account used for your delivered order to submit a verified review.
              </p>
              <Link
                to="/login"
                state={{ from: location.pathname }}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-espresso px-5 py-2.5 text-sm font-medium text-ivory transition hover:bg-espresso/90"
              >
                <LogIn className="h-4 w-4" />
                Sign in to review
              </Link>
            </div>
          ) : hasAlreadyReviewed && !successMsg ? (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-gold/40 bg-white p-5 text-sm text-espresso">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
              <div>
                <p className="font-medium">You have already reviewed this piece.</p>
                <p className="mt-1 text-xs text-taupe">
                  One verified review is allowed per customer per product.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                  Your Rating *
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                    {[1, 2, 3, 4, 5].map((value) => {
                      const filled = value <= (hoveredRating || selectedRating);
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={selectedRating === value}
                          aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                          onMouseEnter={() => setHoveredRating(value)}
                          onMouseLeave={() => setHoveredRating(0)}
                          onClick={() => setSelectedRating(value)}
                          className="cursor-pointer p-1 transition hover:scale-110 focus:outline-none"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              filled ? "fill-gold text-gold" : "text-espresso/25"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-sm font-medium text-gold-dark">{activeStarLabel}</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                  >
                    Your Review <span className="font-normal normal-case">(optional)</span>
                  </label>
                  <span className="text-xs text-taupe/75">{comment.length}/1000</span>
                </div>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Share how the finish, weight, and packaging felt in person..."
                  className="mt-2 w-full rounded-xl border border-champagne bg-white px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !productId}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-medium text-ivory transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Review"
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-champagne bg-white p-10 text-center">
          <Star className="mx-auto h-8 w-8 text-gold/70" />
          <p className="mt-3 font-serif text-2xl text-espresso">No reviews yet</p>
          <p className="mt-1 text-sm text-taupe">
            Once a customer receives this piece, their verified feedback will appear here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-champagne rounded-3xl border border-champagne bg-white px-6 sm:px-8">
          {reviews.map((review) => {
            const reviewerName = review.user?.name || review.author || "Customer";
            const reviewDate = formatReviewDate(review.createdAt);
            const showVerified = Boolean(review.isVerifiedPurchase);

            return (
              <li key={review.id} className="py-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cream font-serif text-base font-semibold text-espresso">
                      {reviewerName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-espresso">
                          {reviewerName}
                        </span>
                        {showVerified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                            <ShieldCheck className="h-3 w-3" />
                            Verified Buyer
                          </span>
                        )}
                      </div>
                      {reviewDate && (
                        <p className="text-xs text-taupe">{reviewDate}</p>
                      )}
                    </div>
                  </div>

                  <StarRow rating={review.rating} size="sm" />
                </div>

                {review.title && (
                  <h4 className="mt-3 font-serif text-xl font-semibold text-espresso">
                    {review.title}
                  </h4>
                )}

                {review.comment ? (
                  <p className="mt-2.5 text-sm leading-relaxed text-espresso/85">
                    {review.comment}
                  </p>
                ) : (
                  <p className="mt-2.5 text-xs italic text-taupe">Rated without a written comment.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}