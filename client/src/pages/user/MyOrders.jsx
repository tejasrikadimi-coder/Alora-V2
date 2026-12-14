import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Heart,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Star,
  User,
} from "lucide-react";
import { cancelOrder, getMyOrders } from "../../api/orderApi.js";
import { submitProductReview } from "../../api/productApi.js";
import CancelOrderModal from "../../components/order/CancelOrderModal.jsx";
import OrderTracker6Step from "../../components/order/OrderTracker6Step.jsx";
import ReviewModal from "../../components/order/ReviewModal.jsx";
import { formatCurrency } from "../../utils/currency.js";

const CANCELLABLE_STATUSES = ["PLACED", "CONFIRMED"];

const STATUS_BADGE_MAP = {
  PLACED: { label: "Placed", className: "border-champagne bg-cream text-espresso" },
  CONFIRMED: { label: "Confirmed", className: "border-amber-200 bg-amber-50 text-amber-900" },
  CRAFTING: { label: "Crafting", className: "border-gold/40 bg-gold/15 text-gold-dark" },
  SHIPPED: { label: "Shipped", className: "border-sky-200 bg-sky-50 text-sky-900" },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    className: "border-indigo-200 bg-indigo-50 text-indigo-900",
  },
  DELIVERED: {
    label: "Delivered",
    className: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  CANCELLED: { label: "Cancelled", className: "border-rose-200 bg-rose-50 text-rose-900" },
};

const PAYMENT_STATUS_MAP = {
  PAID: { label: "Paid", className: "bg-emerald-100 text-emerald-900" },
  PENDING: { label: "Pending", className: "bg-amber-100 text-amber-900" },
  FAILED: { label: "Failed", className: "bg-rose-100 text-rose-900" },
  REFUNDED: { label: "Refunded", className: "bg-sky-100 text-sky-900" },
};

const PAYMENT_METHOD_LABEL = {
  COD: "Cash on Delivery",
  UPI: "UPI",
  CARD: "Card",
  NETBANKING: "Netbanking",
  WALLET: "Wallet",
};

const FILTER_TABS = [
  { id: "ALL", label: "All Orders" },
  { id: "ACTIVE", label: "In Progress" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "CANCELLED", label: "Cancelled" },
];

function formatDate(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatIndianPhone(phone) {
  const cleaned = String(phone || "").trim();
  if (!cleaned) return "";
  return cleaned.startsWith("+") ? cleaned : `+91 ${cleaned}`;
}

function parseNotes(notes) {
  if (!notes) return [];
  return String(notes)
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
}

export default function MyOrders() {
  const [searchParams] = useSearchParams();
  const highlightParam = (
    searchParams.get("highlight") ||
    searchParams.get("order") ||
    ""
  )
    .trim()
    .toUpperCase();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [expandedIds, setExpandedIds] = useState({});
  const [copiedCode, setCopiedCode] = useState("");
  const [banner, setBanner] = useState({ type: "", message: "" });

  // Local map mirrors newly submitted reviews immediately on top of backend userReview
  const [localReviews, setLocalReviews] = useState({});

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [reviewContext, setReviewContext] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getMyOrders();
      const list = response?.data?.data?.orders ?? response?.data?.orders ?? [];
      const safeList = Array.isArray(list) ? list : [];
      setOrders(safeList);

      // Expand highlighted order or the newest order by default
      if (safeList.length > 0) {
        const matched = highlightParam
          ? safeList.find(
              (o) =>
                String(o.orderNumber || "").toUpperCase() === highlightParam ||
                String(o.id || "").toUpperCase() === highlightParam
            )
          : safeList[0];
        if (matched) {
          setExpandedIds((prev) => ({ ...prev, [matched.id]: true }));
        }
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not load your orders. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [highlightParam]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const counts = useMemo(() => {
    const active = orders.filter(
      (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
    ).length;
    const delivered = orders.filter((o) => o.status === "DELIVERED").length;
    const cancelled = orders.filter((o) => o.status === "CANCELLED").length;
    return { ALL: orders.length, ACTIVE: active, DELIVERED: delivered, CANCELLED: cancelled };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeFilter === "ACTIVE") {
      return orders.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED");
    }
    if (activeFilter === "DELIVERED") {
      return orders.filter((o) => o.status === "DELIVERED");
    }
    if (activeFilter === "CANCELLED") {
      return orders.filter((o) => o.status === "CANCELLED");
    }
    return orders;
  }, [orders, activeFilter]);

  const toggleExpanded = (orderId) => {
    setExpandedIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const handleCopyCode = async (orderNumber) => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopiedCode(orderNumber);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === orderNumber ? "" : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleConfirmCancel = async (reason) => {
    if (!cancelTarget) return;
    setCancelling(true);
    setBanner({ type: "", message: "" });
    try {
      const response = await cancelOrder(cancelTarget.id, reason);
      const data = response?.data?.data ?? {};
      const updatedOrder = data.order;
      const serverMsg =
        response?.data?.message || `Order ${cancelTarget.orderNumber} has been cancelled.`;

      if (updatedOrder) {
        setOrders((prev) =>
          prev.map((existing) => {
            if (existing.id !== updatedOrder.id) return existing;
            const prevReviewByProduct = new Map(
              (existing.items || []).map((item) => [item.productId, item.userReview])
            );
            return {
              ...updatedOrder,
              items: (updatedOrder.items || []).map((item) => ({
                ...item,
                userReview: item.userReview || prevReviewByProduct.get(item.productId) || null,
              })),
            };
          })
        );
      } else {
        await loadOrders();
      }

      setCancelTarget(null);
      setBanner({ type: "success", message: serverMsg });
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (productId, payload) => {
    const response = await submitProductReview(productId, payload);
    const createdReview = response?.data?.data?.review || {
      productId,
      rating: payload.rating,
      comment: payload.comment || null,
      isVerifiedPurchase: true,
    };

    setLocalReviews((prev) => ({
      ...prev,
      [productId]: createdReview,
    }));

    setReviewContext(null);
    setBanner({
      type: "success",
      message: "Thank you! Your verified buyer review has been published.",
    });
  };

  const handleAlreadyReviewed = (productId) => {
    setLocalReviews((prev) => ({
      ...prev,
      [productId]: prev[productId] || { productId, alreadyReviewed: true },
    }));
  };

  return (
    <div className="bg-ivory text-espresso">
      {/* Header Band */}
      <section className="border-b border-champagne bg-espresso px-6 py-14 text-ivory">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
              My Account
            </p>
            <h1 className="mt-1 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              My Orders
            </h1>
            <p className="mt-2 max-w-xl text-sm text-ivory/75">
              Track every handcrafted piece from order confirmation to doorstep delivery, cancel
              eligible orders, and review delivered jewelry.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/collections"
              className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-gold/15 px-4 py-2 text-xs font-medium text-gold transition hover:bg-gold hover:text-espresso"
            >
              <Sparkles className="size-3.5" />
              Shop Collections
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 bg-ivory/10 px-4 py-2 text-xs font-medium text-ivory transition hover:border-gold hover:text-gold"
            >
              <User className="size-3.5" />
              Profile
            </Link>
            <Link
              to="/wishlist"
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 bg-ivory/10 px-4 py-2 text-xs font-medium text-ivory transition hover:border-gold hover:text-gold"
            >
              <Heart className="size-3.5" />
              Wishlist
            </Link>
            <Link
              to="/cart"
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 bg-ivory/10 px-4 py-2 text-xs font-medium text-ivory transition hover:border-gold hover:text-gold"
            >
              <ShoppingBag className="size-3.5" />
              Cart
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-12">
        {/* Summary Stats */}
        {!loading && !error && orders.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
              <p className="font-serif text-3xl font-semibold text-espresso">{counts.ALL}</p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                Total Orders
              </p>
            </div>
            <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
              <p className="font-serif text-3xl font-semibold text-gold-dark">{counts.ACTIVE}</p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                In Progress
              </p>
            </div>
            <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
              <p className="font-serif text-3xl font-semibold text-emerald-800">
                {counts.DELIVERED}
              </p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                Delivered
              </p>
            </div>
            <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
              <p className="font-serif text-3xl font-semibold text-rose-800">
                {counts.CANCELLED}
              </p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                Cancelled
              </p>
            </div>
          </div>
        )}

        {/* Status Banner */}
        {banner.message && (
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
              banner.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-900"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === "error" ? (
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner({ type: "", message: "" })}
              className="cursor-pointer text-xs font-semibold opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Filter Tabs */}
        {!loading && !error && orders.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter orders">
              {FILTER_TABS.map((tab) => {
                const selected = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`cursor-pointer rounded-full border px-4 py-2 text-xs font-semibold tracking-wide transition ${
                      selected
                        ? "border-espresso bg-espresso text-ivory"
                        : "border-champagne bg-white text-espresso hover:border-gold-dark"
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                        selected ? "bg-gold/25 text-gold" : "bg-cream text-taupe"
                      }`}
                    >
                      {counts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={loadOrders}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-champagne bg-white px-4 py-2 text-xs font-medium text-taupe transition hover:border-espresso hover:text-espresso"
            >
              <RotateCcw className="size-3.5" />
              Refresh
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="space-y-5">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-72 animate-pulse rounded-3xl border border-champagne bg-white p-6"
              >
                <div className="flex justify-between">
                  <div className="h-6 w-40 rounded-lg bg-cream" />
                  <div className="h-6 w-24 rounded-lg bg-cream" />
                </div>
                <div className="mt-6 h-20 rounded-2xl bg-cream/70" />
                <div className="mt-5 h-16 rounded-2xl bg-cream/50" />
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="rounded-3xl border border-red-200 bg-red-50 px-6 py-12 text-center text-red-900">
            <AlertCircle className="mx-auto size-8 text-red-700" />
            <h2 className="mt-3 font-serif text-2xl font-semibold">Unable to load orders</h2>
            <p className="mt-1.5 text-sm text-red-800">{error}</p>
            <button
              type="button"
              onClick={loadOrders}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-red-300 bg-white px-6 py-2.5 text-sm font-semibold text-red-800 transition hover:bg-red-100"
            >
              <RotateCcw className="size-4" />
              Retry
            </button>
          </div>
        )}

        {/* Empty State (No Orders at All) */}
        {!loading && !error && orders.length === 0 && (
          <div className="rounded-3xl border border-dashed border-champagne bg-white px-6 py-16 text-center">
            <span className="mx-auto inline-flex size-16 items-center justify-center rounded-full bg-cream text-gold-dark">
              <Package className="size-7" />
            </span>
            <h2 className="mt-5 font-serif text-3xl font-semibold text-espresso">
              No orders yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-taupe">
              When you place an order, you can follow every stage here from studio crafting right
              through to doorstep delivery.
            </p>
            <Link
              to="/collections"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-espresso px-7 py-3 text-sm font-semibold text-ivory transition hover:bg-espresso/90"
            >
              <Sparkles className="size-4 text-gold" />
              Explore Collections
            </Link>
          </div>
        )}

        {/* Filter-Empty State */}
        {!loading && !error && orders.length > 0 && filteredOrders.length === 0 && (
          <div className="rounded-3xl border border-dashed border-champagne bg-white px-6 py-12 text-center">
            <p className="font-serif text-2xl font-semibold text-espresso">
              No matching orders
            </p>
            <p className="mt-1 text-sm text-taupe">
              There are currently no orders under this filter.
            </p>
            <button
              type="button"
              onClick={() => setActiveFilter("ALL")}
              className="mt-4 cursor-pointer rounded-full border border-champagne bg-ivory px-5 py-2 text-xs font-semibold text-espresso transition hover:border-espresso"
            >
              Show All Orders
            </button>
          </div>
        )}

        {/* Order Cards */}
        {!loading && !error && filteredOrders.length > 0 && (
          <div className="space-y-6">
            {filteredOrders.map((order) => {
              const statusMeta = STATUS_BADGE_MAP[order.status] || {
                label: order.status,
                className: "border-champagne bg-cream text-espresso",
              };
              const payment = order.payment;
              const paymentStatusMeta = payment
                ? PAYMENT_STATUS_MAP[payment.status] || {
                    label: payment.status,
                    className: "bg-cream text-taupe",
                  }
                : null;
              const paymentMethodLabel = payment
                ? PAYMENT_METHOD_LABEL[payment.method] || payment.method
                : "Cash on Delivery";
              const isCod = !payment || payment.provider === "COD";
              const canCancel = CANCELLABLE_STATUSES.includes(order.status);
              const isDelivered = order.status === "DELIVERED";
              const isExpanded = Boolean(expandedIds[order.id]);
              const isHighlighted =
                highlightParam &&
                (String(order.orderNumber || "").toUpperCase() === highlightParam ||
                  String(order.id || "").toUpperCase() === highlightParam);
              const noteParts = parseNotes(order.notes);
              const shipping = order.shippingAddress || {};

              return (
                <article
                  key={order.id}
                  className={`overflow-hidden rounded-3xl border bg-white shadow-xs transition ${
                    isHighlighted ? "border-gold ring-2 ring-gold/25" : "border-champagne"
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-champagne/80 bg-cream/40 px-5 py-4 sm:px-6">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-serif text-2xl font-semibold tracking-wide text-espresso">
                          {order.orderNumber}
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(order.orderNumber)}
                          aria-label={`Copy order number ${order.orderNumber}`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-champagne bg-white px-2.5 py-0.5 text-[11px] font-medium text-taupe transition hover:border-gold-dark hover:text-espresso"
                        >
                          {copiedCode === order.orderNumber ? (
                            <>
                              <Check className="size-3 text-emerald-700" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" />
                              Copy
                            </>
                          )}
                        </button>
                        <span
                          className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-taupe">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="size-3.5 text-gold-dark" />
                          Placed {formatDate(order.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          {isCod ? (
                            <Banknote className="size-3.5 text-gold-dark" />
                          ) : (
                            <CreditCard className="size-3.5 text-gold-dark" />
                          )}
                          {paymentMethodLabel}
                          {paymentStatusMeta && (
                            <span
                              className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${paymentStatusMeta.className}`}
                            >
                              {paymentStatusMeta.label}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-taupe">
                        Total Amount
                      </p>
                      <p className="font-serif text-2xl font-semibold text-espresso">
                        {formatCurrency(order.totalAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Tracker + Items Body */}
                  <div className="space-y-6 px-5 py-6 sm:px-6">
                    <OrderTracker6Step
                      status={order.status}
                      paymentStatus={payment?.status}
                      paymentProvider={payment?.provider}
                    />

                    {/* Ordered Items */}
                    <div>
                      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-taupe">
                        Items ({(order.items || []).length})
                      </p>
                      <ul className="divide-y divide-champagne/70 rounded-2xl border border-champagne/80 bg-ivory/40">
                        {(order.items || []).map((item) => {
                          const product = item.product || {};
                          const productPath = product.slug
                            ? `/products/${product.slug}`
                            : item.productId
                              ? `/products/${item.productId}`
                              : null;
                          const reviewData = localReviews[item.productId] || item.userReview;
                          const hasReview = Boolean(reviewData);

                          return (
                            <li
                              key={item.id || item.productId}
                              className="flex flex-wrap items-center gap-4 p-3.5 sm:p-4"
                            >
                              <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-champagne/70 bg-cream/60">
                                {product.imageUrl ? (
                                  <img
                                    src={product.imageUrl}
                                    alt={product.name || "Jewelry item"}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-taupe">
                                    <Sparkles className="size-5" />
                                  </div>
                                )}
                              </div>

                              <div className="min-w-[160px] flex-1">
                                {productPath ? (
                                  <Link
                                    to={productPath}
                                    className="font-serif text-lg font-semibold text-espresso transition hover:text-gold-dark"
                                  >
                                    {product.name || "Alora Jewelry Piece"}
                                  </Link>
                                ) : (
                                  <p className="font-serif text-lg font-semibold text-espresso">
                                    {product.name || "Alora Jewelry Piece"}
                                  </p>
                                )}
                                <p className="mt-0.5 text-xs text-taupe">
                                  Qty {item.quantity} &times; {formatCurrency(item.unitPrice)}
                                </p>
                              </div>

                              <div className="ml-auto flex flex-col items-end gap-2">
                                <p className="text-sm font-semibold text-espresso">
                                  {formatCurrency(item.totalPrice)}
                                </p>

                                {isDelivered && (
                                  hasReview ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                                      <Star className="size-3 fill-emerald-600 text-emerald-600" />
                                      {reviewData.rating
                                        ? `Reviewed ${reviewData.rating}/5`
                                        : "Reviewed"}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReviewContext({
                                          item,
                                          orderNumber: order.orderNumber,
                                        })
                                      }
                                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gold-dark bg-white px-3.5 py-1.5 text-xs font-semibold text-gold-dark transition hover:bg-gold hover:text-espresso"
                                    >
                                      <Star className="size-3.5" />
                                      Rate &amp; Review
                                    </button>
                                  )
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {/* Expandable Details */}
                    {isExpanded && (
                      <div className="grid gap-4 rounded-2xl border border-champagne bg-cream/35 p-5 sm:grid-cols-2">
                        {/* Shipping Address */}
                        <div>
                          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                            <MapPin className="size-3.5 text-gold-dark" />
                            Shipping Address
                          </h3>
                          <div className="mt-2.5 space-y-1 text-sm text-espresso/90">
                            <p className="font-semibold text-espresso">{shipping.name}</p>
                            <p className="text-taupe">
                              {shipping.line1}
                              {shipping.line2 ? `, ${shipping.line2}` : ""}
                            </p>
                            <p className="text-taupe">
                              {shipping.city}, {shipping.state} &ndash;{" "}
                              <span className="font-medium text-espresso">{shipping.pincode}</span>
                            </p>
                            {shipping.phone && (
                              <p className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-espresso/85">
                                <Phone className="size-3.5 text-gold-dark" />
                                {formatIndianPhone(shipping.phone)}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Price & Payment Breakdown */}
                        <div>
                          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                            Payment Summary
                          </h3>
                          <dl className="mt-2.5 space-y-1.5 text-sm">
                            <div className="flex justify-between text-taupe">
                              <dt>Subtotal</dt>
                              <dd className="font-medium text-espresso">
                                {formatCurrency(order.subtotal)}
                              </dd>
                            </div>
                            <div className="flex justify-between text-taupe">
                              <dt>Shipping</dt>
                              <dd
                                className={
                                  Number(order.shippingFee) === 0
                                    ? "font-semibold text-emerald-700"
                                    : "font-medium text-espresso"
                                }
                              >
                                {Number(order.shippingFee) === 0
                                  ? "Free"
                                  : formatCurrency(order.shippingFee)}
                              </dd>
                            </div>
                            {Number(order.taxAmount) > 0 && (
                              <div className="flex justify-between text-taupe">
                                <dt>Tax</dt>
                                <dd className="font-medium text-espresso">
                                  {formatCurrency(order.taxAmount)}
                                </dd>
                              </div>
                            )}
                            <div className="flex justify-between border-t border-champagne pt-2 font-semibold text-espresso">
                              <dt>Total</dt>
                              <dd>{formatCurrency(order.totalAmount)}</dd>
                            </div>
                          </dl>

                          {payment?.paidAt && (
                            <p className="mt-2.5 text-[11px] text-taupe">
                              Paid on {formatDateTime(payment.paidAt)}
                            </p>
                          )}
                        </div>

                        {/* Notes / Cancellation History */}
                        {noteParts.length > 0 && (
                          <div className="border-t border-champagne pt-4 sm:col-span-2">
                            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                              Order Notes
                            </h3>
                            <ul className="mt-2 space-y-1 text-xs text-espresso/85">
                              {noteParts.map((part, idx) => (
                                <li key={`${order.id}-note-${idx}`} className="flex gap-2">
                                  <span className="text-gold-dark">&bull;</span>
                                  <span>{part}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-champagne/80 bg-ivory/60 px-5 py-3.5 sm:px-6">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(order.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-espresso transition hover:text-gold-dark"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="size-4" />
                          Hide Details
                        </>
                      ) : (
                        <>
                          <ChevronDown className="size-4" />
                          View Shipping &amp; Invoice Details
                        </>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(order)}
                          className="cursor-pointer rounded-full border border-rose-300 bg-white px-4 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                        >
                          Cancel Order
                        </button>
                      )}

                      {(order.status === "CANCELLED" && payment?.status === "PAID") && (
                        <Link
                          to="/contact"
                          className="rounded-full border border-champagne bg-white px-4 py-1.5 text-xs font-medium text-espresso transition hover:border-espresso"
                        >
                          Refund Support
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Cancel Order Modal */}
      <CancelOrderModal
        open={Boolean(cancelTarget)}
        order={cancelTarget}
        submitting={cancelling}
        onClose={() => {
          if (!cancelling) setCancelTarget(null);
        }}
        onConfirm={handleConfirmCancel}
      />

      {/* Interactive Rate & Review Modal */}
      <ReviewModal
        open={Boolean(reviewContext)}
        item={reviewContext?.item || null}
        orderNumber={reviewContext?.orderNumber || ""}
        onClose={() => setReviewContext(null)}
        onSubmit={handleSubmitReview}
        onAlreadyReviewed={handleAlreadyReviewed}
      />
    </div>
  );
}