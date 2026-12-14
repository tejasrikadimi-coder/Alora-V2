import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Eye,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  Sparkles,
  Truck,
  User,
  X,
} from "lucide-react";
import {
  getAdminOrders,
  getAdminStats,
  updateAdminOrderStatus,
} from "../../api/adminApi.js";
import AdminLayout from "../../components/admin/AdminLayout.jsx";
import OrderTracker6Step from "../../components/order/OrderTracker6Step.jsx";
import { ORDER_STATUSES } from "../../utils/constants.js";
import { formatCurrency } from "../../utils/currency.js";

const ALL_STATUSES = [...ORDER_STATUSES, "CANCELLED"];

// Mirrors server/src/controllers/adminController.js ALLOWED_TRANSITIONS
const ALLOWED_TRANSITIONS = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CRAFTING", "SHIPPED", "CANCELLED"],
  CRAFTING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const STATUS_META = {
  PLACED: {
    label: "Placed",
    badge: "border-champagne bg-cream text-espresso",
  },
  CONFIRMED: {
    label: "Confirmed",
    badge: "border-amber-200 bg-amber-50 text-amber-900",
  },
  CRAFTING: {
    label: "Crafting",
    badge: "border-gold/40 bg-gold/15 text-gold-dark",
  },
  SHIPPED: {
    label: "Shipped",
    badge: "border-sky-200 bg-sky-50 text-sky-900",
  },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    badge: "border-indigo-200 bg-indigo-50 text-indigo-900",
  },
  DELIVERED: {
    label: "Delivered",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  CANCELLED: {
    label: "Cancelled",
    badge: "border-rose-200 bg-rose-50 text-rose-900",
  },
};

const PAYMENT_STATUS_META = {
  PAID: { label: "Paid", badge: "bg-emerald-100 text-emerald-900" },
  PENDING: { label: "Pending", badge: "bg-amber-100 text-amber-900" },
  FAILED: { label: "Failed", badge: "bg-rose-100 text-rose-900" },
  REFUNDED: { label: "Refunded", badge: "bg-sky-100 text-sky-900" },
};

const PAYMENT_METHOD_LABEL = {
  COD: "COD",
  UPI: "UPI",
  CARD: "Card",
  NETBANKING: "Netbanking",
  WALLET: "Wallet",
};

const PAGE_LIMIT = 15;

function formatShortDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function parseNotes(notes) {
  if (!notes) return [];
  return String(notes)
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
}

function MiniStageBar({ status }) {
  if (status === "CANCELLED") {
    return (
      <span className="mt-1.5 block text-[10px] font-semibold uppercase tracking-wider text-rose-700">
        Order halted
      </span>
    );
  }

  const index = Math.max(0, ORDER_STATUSES.indexOf(status));
  const isDelivered = status === "DELIVERED";

  return (
    <div className="mt-2 flex items-center gap-1" aria-label={`Stage ${index + 1} of 6`}>
      {ORDER_STATUSES.map((stage, i) => (
        <span
          key={stage}
          title={STATUS_META[stage].label}
          className={`h-1.5 flex-1 rounded-full transition ${
            i <= index
              ? isDelivered
                ? "bg-emerald-600"
                : i === index
                  ? "bg-gold"
                  : "bg-espresso"
              : "bg-champagne"
          }`}
        />
      ))}
      <span className="ml-1 text-[10px] font-semibold text-taupe">{index + 1}/6</span>
    </div>
  );
}

function TransitionModal({ state, busy, onClose, onConfirm }) {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!state) return;
    setTrackingNumber("");
    setNote("");
    setError("");
  }, [state?.order?.id, state?.nextStatus]);

  useEffect(() => {
    if (!state) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, busy, onClose]);

  if (!state) return null;

  const { order, nextStatus } = state;
  const isCancelling = nextStatus === "CANCELLED";
  const isShipping = nextStatus === "SHIPPED";
  const isPaid = order.payment?.status === "PAID";
  const isCodPending =
    nextStatus === "DELIVERED" &&
    order.payment?.provider === "COD" &&
    order.payment?.status === "PENDING";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const payload = { status: nextStatus };
    const cleanNote = note.trim();
    const cleanTracking = trackingNumber.trim();
    if (cleanNote) payload.note = cleanNote;
    if (cleanTracking) payload.trackingNumber = cleanTracking;

    try {
      await onConfirm(order, payload);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Status update failed. Please refresh and try again."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/65 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={() => {
        if (!busy) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="transition-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-champagne bg-ivory shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-champagne bg-espresso px-6 py-4 text-ivory">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex size-9 items-center justify-center rounded-full ${
                isCancelling
                  ? "bg-rose-500/20 text-rose-300"
                  : "bg-gold/20 text-gold"
              }`}
            >
              {isCancelling ? (
                <AlertTriangle className="size-4" />
              ) : (
                <Truck className="size-4" />
              )}
            </span>
            <div>
              <h2 id="transition-modal-title" className="font-serif text-2xl font-semibold">
                {isCancelling
                  ? "Cancel Order"
                  : `Move to ${STATUS_META[nextStatus]?.label || nextStatus}`}
              </h2>
              <p className="text-xs text-ivory/70">
                {order.orderNumber} &middot; {order.status} &rarr; {nextStatus}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory/25 text-ivory/80 transition hover:border-gold hover:text-gold disabled:opacity-40"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {isCancelling && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              {isPaid
                ? `Stock will be restored automatically. Since ${formatCurrency(order.totalAmount)} was paid online, a manual refund note will be appended to this order.`
                : "Stock will be restored automatically for COD/unpaid items and the customer will receive a cancellation email."}
            </div>
          )}

          {isCodPending && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              Marking this COD order as delivered will automatically mark payment as{" "}
              <strong>PAID</strong>.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {(isShipping || nextStatus === "OUT_FOR_DELIVERY") && (
            <div>
              <label
                htmlFor="admin-tracking-number"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Tracking / AWB Number{" "}
                <span className="font-normal normal-case">(optional)</span>
              </label>
              <input
                id="admin-tracking-number"
                type="text"
                maxLength={100}
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="e.g., DLHV-998120341"
                className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="admin-status-note"
                className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                {isCancelling ? "Cancellation Reason" : "Status Note"}{" "}
                <span className="font-normal normal-case">(optional)</span>
              </label>
              <span className="text-[11px] text-taupe">{note.length}/500</span>
            </div>
            <textarea
              id="admin-status-note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isCancelling
                  ? "Optional reason emailed to the customer and logged in order notes..."
                  : "Optional message logged in order notes & status update email..."
              }
              className="mt-1.5 w-full resize-none rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-champagne pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="cursor-pointer rounded-full border border-champagne bg-white px-5 py-2 text-sm font-medium text-espresso transition hover:border-espresso disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2 text-sm font-semibold text-white transition disabled:opacity-65 ${
                isCancelling
                  ? "bg-rose-700 hover:bg-rose-800"
                  : "bg-espresso hover:bg-espresso/90"
              }`}
            >
              {busy ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Updating...
                </>
              ) : isCancelling ? (
                "Confirm Cancel"
              ) : (
                `Mark ${STATUS_META[nextStatus]?.label || nextStatus}`
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function OrderDetailsModal({ order, busy, onClose, onUpdateStatus }) {
  const [selectedNext, setSelectedNext] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const allowedNext = useMemo(
    () => (order ? ALLOWED_TRANSITIONS[order.status] || [] : []),
    [order]
  );

  useEffect(() => {
    if (!order) return;
    setSelectedNext(allowedNext[0] || "");
    setTrackingNumber("");
    setNote("");
    setError("");
  }, [order?.id, order?.status, allowedNext]);

  useEffect(() => {
    if (!order) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [order, busy, onClose]);

  if (!order) return null;

  const shipping = order.shippingAddress || {};
  const payment = order.payment;
  const noteParts = parseNotes(order.notes);
  const statusMeta = STATUS_META[order.status] || {
    label: order.status,
    badge: "border-champagne bg-cream text-espresso",
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleApplyStatus = async (event) => {
    event.preventDefault();
    if (!selectedNext) return;
    setError("");
    const payload = { status: selectedNext };
    if (trackingNumber.trim()) payload.trackingNumber = trackingNumber.trim();
    if (note.trim()) payload.note = note.trim();

    try {
      await onUpdateStatus(order, payload);
      setTrackingNumber("");
      setNote("");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not update order status."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/65 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={() => {
        if (!busy) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-champagne bg-ivory shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-champagne bg-espresso px-6 py-5 text-ivory">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id="order-detail-title" className="font-serif text-3xl font-semibold">
                {order.orderNumber}
              </h2>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-ivory/25 bg-ivory/10 px-2.5 py-0.5 text-[11px] font-medium text-ivory/90 hover:border-gold hover:text-gold"
              >
                {copied ? <Check className="size-3 text-emerald-300" /> : <Copy className="size-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${statusMeta.badge}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-ivory/70">
              Placed {formatDateTime(order.createdAt)} &middot; Updated{" "}
              {formatDateTime(order.updatedAt)}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close order details"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-ivory/25 text-ivory/80 transition hover:border-gold hover:text-gold disabled:opacity-40"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 overflow-y-auto px-6 py-6">
          <OrderTracker6Step
            status={order.status}
            paymentStatus={payment?.status}
            paymentProvider={payment?.provider}
          />

          {/* Update Status Form */}
          {allowedNext.length > 0 && (
            <form
              onSubmit={handleApplyStatus}
              className="rounded-2xl border border-gold/40 bg-cream/55 p-4 sm:p-5"
            >
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
                Update 6-Stage Fulfillment Status
              </h3>

              {error && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-taupe">
                    Next Status
                  </label>
                  <select
                    value={selectedNext}
                    onChange={(e) => setSelectedNext(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-champagne bg-white px-3 py-2 text-sm font-medium text-espresso focus:border-gold-dark focus:outline-none"
                  >
                    {allowedNext.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s]?.label || s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-taupe">
                    Tracking No. (opt.)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="AWB / Courier ID"
                    className="mt-1 w-full rounded-xl border border-champagne bg-white px-3 py-2 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-taupe">
                    Admin Note (opt.)
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Note for email & log"
                    className="mt-1 w-full rounded-xl border border-champagne bg-white px-3 py-2 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={busy || !selectedNext}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-white transition disabled:opacity-60 ${
                    selectedNext === "CANCELLED"
                      ? "bg-rose-700 hover:bg-rose-800"
                      : "bg-espresso hover:bg-espresso/90"
                  }`}
                >
                  {busy && <Loader2 className="size-3.5 animate-spin" />}
                  Apply Status Update
                </button>
              </div>
            </form>
          )}

          {/* Customer / Shipping / Payment */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-champagne bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                <User className="size-3.5 text-gold-dark" />
                Customer
              </h3>
              <p className="mt-2.5 text-sm font-semibold text-espresso">
                {order.customer?.name || shipping.name || "Guest"}
              </p>
              {order.customer?.email && (
                <p className="mt-1 flex items-center gap-1.5 break-all text-xs text-taupe">
                  <Mail className="size-3.5 shrink-0 text-gold-dark" />
                  {order.customer.email}
                </p>
              )}
              {shipping.phone && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-taupe">
                  <Phone className="size-3.5 shrink-0 text-gold-dark" />
                  +91 {String(shipping.phone).replace(/^\+?91/, "")}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-champagne bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                <MapPin className="size-3.5 text-gold-dark" />
                Shipping Address
              </h3>
              <div className="mt-2.5 space-y-0.5 text-xs leading-relaxed text-taupe">
                <p className="text-sm font-semibold text-espresso">{shipping.name}</p>
                <p>
                  {shipping.line1}
                  {shipping.line2 ? `, ${shipping.line2}` : ""}
                </p>
                <p>
                  {shipping.city}, {shipping.state} &ndash;{" "}
                  <span className="font-medium text-espresso">{shipping.pincode}</span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-champagne bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                <CreditCard className="size-3.5 text-gold-dark" />
                Payment
              </h3>
              {payment ? (
                <div className="mt-2.5 space-y-1 text-xs text-taupe">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-espresso">
                      {payment.provider} &middot;{" "}
                      {PAYMENT_METHOD_LABEL[payment.method] || payment.method}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        PAYMENT_STATUS_META[payment.status]?.badge || "bg-cream text-taupe"
                      }`}
                    >
                      {payment.status}
                    </span>
                  </div>
                  <p>Amount: {formatCurrency(payment.amount)}</p>
                  {payment.transactionId && (
                    <p className="truncate font-mono text-[11px]" title={payment.transactionId}>
                      Txn: {payment.transactionId}
                    </p>
                  )}
                  {payment.providerOrderId && (
                    <p className="truncate font-mono text-[11px]" title={payment.providerOrderId}>
                      Ref: {payment.providerOrderId}
                    </p>
                  )}
                  {payment.paidAt && <p>Paid: {formatDateTime(payment.paidAt)}</p>}
                </div>
              ) : (
                <p className="mt-2.5 text-xs text-taupe">No payment record attached.</p>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="overflow-hidden rounded-2xl border border-champagne bg-white">
            <div className="border-b border-champagne bg-cream/40 px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
              Ordered Pieces ({(order.items || []).length})
            </div>
            <ul className="divide-y divide-champagne/70">
              {(order.items || []).map((item) => {
                const product = item.product || {};
                const productHref = product.slug
                  ? `/products/${product.slug}`
                  : `/products/${item.productId}`;
                return (
                  <li key={item.id || item.productId} className="flex items-center gap-4 p-4">
                    <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-champagne/70 bg-cream/60">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name || "Item"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-taupe">
                          <Sparkles className="size-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={productHref}
                        className="truncate font-serif text-lg font-semibold text-espresso hover:text-gold-dark"
                      >
                        {product.name || "Alora Piece"}
                      </Link>
                      <p className="text-xs text-taupe">
                        Qty {item.quantity} &times; {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-espresso">
                      {formatCurrency(item.totalPrice)}
                    </p>
                  </li>
                );
              })}
            </ul>
            <dl className="space-y-1 border-t border-champagne bg-ivory/60 px-4 py-3 text-xs">
              <div className="flex justify-between text-taupe">
                <dt>Subtotal</dt>
                <dd className="font-medium text-espresso">{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-taupe">
                <dt>Shipping</dt>
                <dd className="font-medium text-espresso">
                  {Number(order.shippingFee) === 0
                    ? "Free"
                    : formatCurrency(order.shippingFee)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-champagne pt-1.5 text-sm font-semibold text-espresso">
                <dt>Total</dt>
                <dd>{formatCurrency(order.totalAmount)}</dd>
              </div>
            </dl>
          </div>

          {/* Notes Timeline */}
          {noteParts.length > 0 && (
            <div className="rounded-2xl border border-champagne bg-white p-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                Notes &amp; Fulfillment Log
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs text-espresso/90">
                {noteParts.map((part, idx) => (
                  <li key={`${order.id}-log-${idx}`} className="flex gap-2">
                    <span className="text-gold-dark">&bull;</span>
                    <span>{part}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function ManageOrders() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState({ type: "", message: "" });

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);

  const [busyOrderId, setBusyOrderId] = useState("");
  const [transitionModal, setTransitionModal] = useState(null);
  const [detailOrder, setDetailOrder] = useState(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadStats = useCallback(async () => {
    try {
      const response = await getAdminStats();
      setStats(response?.data?.data || null);
    } catch {
      // Non-blocking KPI strip
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        limit: PAGE_LIMIT,
        sort: sortBy,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter) params.status = statusFilter;
      if (paymentFilter) params.paymentStatus = paymentFilter;

      const response = await getAdminOrders(params);
      const data = response?.data?.data ?? {};
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Failed to load orders."
      );
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, debouncedSearch, statusFilter, paymentFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const executeStatusUpdate = async (order, payload) => {
    setBusyOrderId(order.id);
    setBanner({ type: "", message: "" });
    try {
      const response = await updateAdminOrderStatus(order.id, payload);
      const data = response?.data?.data ?? {};
      const updated = data.order;
      const emailInfo = data.emailNotification;

      if (updated) {
        setOrders((prev) =>
          prev.map((row) => (row.id === updated.id ? updated : row))
        );
        setDetailOrder((prev) => (prev?.id === updated.id ? updated : prev));
      } else {
        await loadOrders();
      }

      loadStats();

      const emailNote = emailInfo?.sent
        ? " Customer notification email sent."
        : emailInfo?.skipped
          ? ""
          : " (DB updated; email notification unavailable.)";

      const refundNote = data.refundRequired
        ? " Manual refund required for prepaid payment."
        : "";

      setBanner({
        type: "success",
        message: `${order.orderNumber} updated to ${payload.status}.${refundNote}${emailNote}`,
      });
      setTransitionModal(null);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Could not update order status.";
      setBanner({ type: "error", message: msg });
      throw err;
    } finally {
      setBusyOrderId("");
    }
  };

  const handleInlineSelect = (order, nextStatus) => {
    if (!nextStatus || nextStatus === order.status) return;
    if (
      nextStatus === "SHIPPED" ||
      nextStatus === "CANCELLED"
    ) {
      setTransitionModal({ order, nextStatus });
      return;
    }
    executeStatusUpdate(order, { status: nextStatus }).catch(() => {});
  };

  const hasFilters = Boolean(
    searchInput.trim() || statusFilter || paymentFilter || sortBy !== "newest"
  );

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("");
    setPaymentFilter("");
    setSortBy("newest");
    setPage(1);
  };

  const studioCount =
    (stats?.orders?.byStatus?.CONFIRMED || 0) +
    (stats?.orders?.byStatus?.CRAFTING || 0);
  const transitCount =
    (stats?.orders?.byStatus?.SHIPPED || 0) +
    (stats?.orders?.byStatus?.OUT_FOR_DELIVERY || 0);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
              Fulfillment Console
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-espresso sm:text-4xl">
              Manage Orders
            </h1>
            <p className="mt-1 text-sm text-taupe">
              Search orders, inspect payments, and advance pieces along the 6-stage journey.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              loadOrders();
              loadStats();
            }}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-champagne bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-espresso transition hover:border-gold-dark hover:text-gold-dark disabled:opacity-60"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Summary KPIs */}
        {stats?.orders && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => {
                setStatusFilter("");
                setPage(1);
              }}
              className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                statusFilter === ""
                  ? "border-espresso bg-espresso text-ivory"
                  : "border-champagne bg-white text-espresso hover:border-gold-dark"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                Total Orders
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold">
                {stats.orders.total ?? 0}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("PLACED");
                setPage(1);
              }}
              className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                statusFilter === "PLACED"
                  ? "border-amber-500 bg-amber-50 text-amber-950"
                  : "border-champagne bg-white text-espresso hover:border-gold-dark"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                New / Placed
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-amber-900">
                {stats.orders.byStatus?.PLACED ?? 0}
              </p>
            </button>

            <div className="rounded-2xl border border-champagne bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                Confirmed / Crafting
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-gold-dark">
                {studioCount}
              </p>
            </div>

            <div className="rounded-2xl border border-champagne bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                Shipped / Out
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-sky-900">
                {transitCount}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("DELIVERED");
                setPage(1);
              }}
              className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
                statusFilter === "DELIVERED"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                  : "border-champagne bg-white text-espresso hover:border-gold-dark"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                Delivered
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-emerald-800">
                {stats.orders.delivered ?? 0}
              </p>
            </button>
          </div>
        )}

        {/* Feedback Banner */}
        {banner.message && (
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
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

        {/* Search & Filters */}
        <div className="rounded-3xl border border-champagne bg-white p-4 shadow-xs sm:p-5">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-taupe" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search order #, customer name, email, or phone..."
                className="w-full rounded-xl border border-champagne bg-ivory/70 py-2.5 pl-10 pr-4 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by order status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-champagne bg-ivory/70 px-3 py-2.5 text-sm text-espresso focus:border-gold-dark focus:outline-none"
              >
                <option value="">All Statuses</option>
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by payment status"
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-champagne bg-ivory/70 px-3 py-2.5 text-sm text-espresso focus:border-gold-dark focus:outline-none"
              >
                <option value="">All Payments</option>
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Sort orders"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-champagne bg-ivory/70 px-3 py-2.5 text-sm text-espresso focus:border-gold-dark focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="amount_desc">Amount: High to Low</option>
                <option value="amount_asc">Amount: Low to High</option>
              </select>
            </div>

            <div className="flex md:col-span-1">
              <button
                type="button"
                disabled={!hasFilters}
                onClick={resetFilters}
                className="w-full cursor-pointer rounded-xl border border-champagne px-3 py-2.5 text-xs font-semibold text-taupe transition hover:border-espresso hover:text-espresso disabled:cursor-not-allowed disabled:opacity-40"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-hidden rounded-3xl border border-champagne bg-white shadow-xs">
          {loading ? (
            <div className="space-y-3 p-6">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className="h-14 animate-pulse rounded-xl bg-cream/65" />
              ))}
            </div>
          ) : error ? (
            <div className="px-6 py-14 text-center text-red-900">
              <AlertCircle className="mx-auto size-8 text-red-700" />
              <p className="mt-3 font-serif text-2xl font-semibold">
                Unable to load orders
              </p>
              <p className="mt-1 text-sm text-red-800">{error}</p>
              <button
                type="button"
                onClick={loadOrders}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full border border-red-300 bg-white px-5 py-2 text-xs font-semibold text-red-800 hover:bg-red-50"
              >
                <RefreshCw className="size-3.5" />
                Retry
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Package className="mx-auto size-10 text-gold-dark/70" />
              <h2 className="mt-3 font-serif text-2xl font-semibold text-espresso">
                No orders found
              </h2>
              <p className="mt-1 text-sm text-taupe">
                {hasFilters
                  ? "Try clearing your search or status filters."
                  : "New customer orders will appear here automatically."}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 cursor-pointer rounded-full border border-champagne bg-ivory px-5 py-2 text-xs font-semibold text-espresso hover:border-espresso"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-champagne bg-cream/60 text-[11px] font-semibold uppercase tracking-[0.14em] text-taupe">
                    <th className="px-5 py-3.5">Order</th>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Items &amp; Total</th>
                    <th className="px-4 py-3.5">Payment</th>
                    <th className="px-4 py-3.5">6-Stage Progress &amp; Status</th>
                    <th className="px-5 py-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-champagne/65">
                  {orders.map((order) => {
                    const payment = order.payment;
                    const isCod = !payment || payment.provider === "COD";
                    const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
                    const isLocked = allowedNext.length === 0;
                    const isBusy = busyOrderId === order.id;
                    const itemCount = (order.items || []).reduce(
                      (sum, item) => sum + (Number(item.quantity) || 1),
                      0
                    );
                    const payMeta = payment
                      ? PAYMENT_STATUS_META[payment.status] || {
                          label: payment.status,
                          badge: "bg-cream text-taupe",
                        }
                      : null;

                    return (
                      <tr
                        key={order.id}
                        className="transition hover:bg-ivory/75"
                      >
                        <td className="px-5 py-4 align-top">
                          <p className="font-serif text-lg font-semibold text-espresso">
                            {order.orderNumber}
                          </p>
                          <p className="text-xs text-taupe">
                            {formatShortDate(order.createdAt)}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <p className="font-medium text-espresso">
                            {order.customer?.name || order.shippingAddress?.name || "-"}
                          </p>
                          <p className="max-w-[200px] truncate text-xs text-taupe">
                            {order.customer?.email || order.shippingAddress?.phone || ""}
                          </p>
                          <p className="text-[11px] text-taupe/80">
                            {order.shippingAddress?.city}, {order.shippingAddress?.state}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <p className="font-semibold text-espresso">
                            {formatCurrency(order.totalAmount)}
                          </p>
                          <p className="text-xs text-taupe">
                            {itemCount} {itemCount === 1 ? "piece" : "pieces"}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-espresso">
                            {isCod ? (
                              <Banknote className="size-3.5 text-gold-dark" />
                            ) : (
                              <CreditCard className="size-3.5 text-gold-dark" />
                            )}
                            <span>
                              {payment
                                ? PAYMENT_METHOD_LABEL[payment.method] || payment.method
                                : "COD"}
                            </span>
                          </div>
                          {payMeta && (
                            <span
                              className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${payMeta.badge}`}
                            >
                              {payMeta.label}
                            </span>
                          )}
                        </td>

                        <td className="w-[230px] px-4 py-4 align-top">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Update status for ${order.orderNumber}`}
                              value={order.status}
                              disabled={isLocked || isBusy}
                              onChange={(e) => handleInlineSelect(order, e.target.value)}
                              className={`w-full cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold focus:border-gold-dark focus:outline-none disabled:cursor-not-allowed disabled:opacity-80 ${
                                STATUS_META[order.status]?.badge ||
                                "border-champagne bg-cream text-espresso"
                              }`}
                            >
                              <option value={order.status}>
                                {STATUS_META[order.status]?.label || order.status}
                              </option>
                              {allowedNext.map((next) => (
                                <option key={next} value={next}>
                                  &rarr; {STATUS_META[next]?.label || next}
                                </option>
                              ))}
                            </select>

                            {isBusy && (
                              <Loader2 className="size-4 shrink-0 animate-spin text-gold-dark" />
                            )}
                          </div>

                          <MiniStageBar status={order.status} />
                        </td>

                        <td className="px-5 py-4 text-right align-top">
                          <button
                            type="button"
                            onClick={() => setDetailOrder(order)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-champagne bg-white px-3.5 py-1.5 text-xs font-semibold text-espresso transition hover:border-gold-dark hover:text-gold-dark"
                          >
                            <Eye className="size-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {!loading && !error && pagination.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-champagne bg-ivory/60 px-5 py-3.5 text-xs text-taupe">
              <span>
                Showing{" "}
                <strong className="text-espresso">
                  {(pagination.page - 1) * pagination.limit + 1}
                </strong>
                &ndash;
                <strong className="text-espresso">
                  {Math.min(pagination.page * pagination.limit, pagination.total)}
                </strong>{" "}
                of <strong className="text-espresso">{pagination.total}</strong> orders
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-champagne bg-white px-3.5 py-1.5 font-semibold text-espresso transition hover:border-espresso disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="size-3.5" />
                  Prev
                </button>
                <span className="px-2 font-medium text-espresso">
                  Page {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-champagne bg-white px-3.5 py-1.5 font-semibold text-espresso transition hover:border-espresso disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal for SHIPPED tracking input / CANCELLED confirmation */}
      <TransitionModal
        state={transitionModal}
        busy={Boolean(transitionModal && busyOrderId === transitionModal.order.id)}
        onClose={() => {
          if (!busyOrderId) setTransitionModal(null);
        }}
        onConfirm={executeStatusUpdate}
      />

      {/* Full Order Details & 6-Step Tracker Modal */}
      <OrderDetailsModal
        order={detailOrder}
        busy={Boolean(detailOrder && busyOrderId === detailOrder.id)}
        onClose={() => {
          if (!busyOrderId) setDetailOrder(null);
        }}
        onUpdateStatus={executeStatusUpdate}
      />
    </AdminLayout>
  );
}