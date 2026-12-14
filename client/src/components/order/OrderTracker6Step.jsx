import {
  Check,
  CheckCircle2,
  MapPin,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  XCircle,
} from "lucide-react";
import { ORDER_STATUSES } from "../../utils/constants.js";

const STAGE_META = {
  PLACED: {
    label: "Placed",
    description: "We have received your order and queued it for confirmation.",
    Icon: ShoppingBag,
  },
  CONFIRMED: {
    label: "Confirmed",
    description: "Your order is confirmed and assigned to our artisan studio.",
    Icon: CheckCircle2,
  },
  CRAFTING: {
    label: "Crafting",
    description: "Your jewelry piece is being carefully handcrafted and finished.",
    Icon: Sparkles,
  },
  SHIPPED: {
    label: "Shipped",
    description: "Dispatched from our studio with insured courier transit.",
    Icon: Truck,
  },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    description: "Your parcel is with the local delivery partner today.",
    Icon: MapPin,
  },
  DELIVERED: {
    label: "Delivered",
    description: "Delivered safely. Rate your pieces below to help other shoppers.",
    Icon: PackageCheck,
  },
};

function getCancelledNote(paymentStatus, paymentProvider) {
  if (paymentStatus === "REFUNDED") {
    return "Your prepaid refund has been processed to your original payment method.";
  }
  if (paymentStatus === "PAID") {
    return "Items were restored to stock. A refund is pending manual initiation by our team.";
  }
  if (paymentProvider === "COD") {
    return "No payment was collected for this Cash on Delivery order.";
  }
  return "No charge was captured for this order.";
}

export default function OrderTracker6Step({
  status = null,
  currentStep = 0,
  paymentStatus = null,
  paymentProvider = null,
}) {
  const normalizedStatus = status ? String(status).toUpperCase() : null;

  if (normalizedStatus === "CANCELLED") {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700">
            <XCircle className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-rose-900">Order Cancelled</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-800/90">
              {getCancelledNote(paymentStatus, paymentProvider)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const resolvedIndex = normalizedStatus
    ? Math.max(0, ORDER_STATUSES.indexOf(normalizedStatus))
    : Math.min(ORDER_STATUSES.length - 1, Math.max(0, Number(currentStep) || 0));

  const isDelivered = resolvedIndex === ORDER_STATUSES.length - 1;
  const activeKey = ORDER_STATUSES[resolvedIndex];
  const activeMeta = STAGE_META[activeKey];
  const progressPercent = (resolvedIndex / (ORDER_STATUSES.length - 1)) * 100;

  return (
    <div className="rounded-2xl border border-champagne/80 bg-ivory/80 px-4 py-5 sm:px-6">
      {/* Desktop Horizontal Tracker */}
      <div className="hidden md:block">
        <div className="relative">
          {/* Background track */}
          <div
            className="absolute left-[8.33%] right-[8.33%] top-5 h-0.5 rounded-full bg-champagne"
            aria-hidden="true"
          />
          {/* Active progress track */}
          <div
            className={`absolute left-[8.33%] top-5 h-0.5 rounded-full transition-all duration-500 ${
              isDelivered ? "bg-emerald-600" : "bg-gold"
            }`}
            style={{ width: `${(progressPercent * 83.34) / 100}%` }}
            aria-hidden="true"
          />

          <ol className="relative grid grid-cols-6 gap-2" aria-label="Order progress tracker">
            {ORDER_STATUSES.map((key, index) => {
              const { label, Icon } = STAGE_META[key];
              const isCompleted = index < resolvedIndex || (isDelivered && index === resolvedIndex);
              const isCurrent = !isDelivered && index === resolvedIndex;

              return (
                <li
                  key={key}
                  className="flex flex-col items-center text-center"
                  aria-current={isCurrent ? "step" : undefined}
                >
                  <div
                    className={`relative z-10 flex size-10 items-center justify-center rounded-full border-2 transition ${
                      isCompleted
                        ? isDelivered
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-espresso bg-espresso text-gold"
                        : isCurrent
                          ? "border-gold bg-white text-gold-dark ring-4 ring-gold/20"
                          : "border-champagne bg-white text-taupe/55"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="size-4 stroke-[2.5]" />
                    ) : (
                      <Icon className="size-4" />
                    )}
                  </div>

                  <span
                    className={`mt-2.5 text-[11px] leading-tight tracking-wide ${
                      isCompleted || isCurrent
                        ? "font-semibold text-espresso"
                        : "font-medium text-taupe/70"
                    }`}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Mobile Vertical Tracker */}
      <ol className="space-y-0 md:hidden" aria-label="Order progress tracker">
        {ORDER_STATUSES.map((key, index) => {
          const { label, Icon } = STAGE_META[key];
          const isCompleted = index < resolvedIndex || (isDelivered && index === resolvedIndex);
          const isCurrent = !isDelivered && index === resolvedIndex;
          const isLast = index === ORDER_STATUSES.length - 1;

          return (
            <li
              key={key}
              className="relative flex items-start gap-3 pb-4 last:pb-0"
              aria-current={isCurrent ? "step" : undefined}
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-0.5 ${
                    index < resolvedIndex
                      ? isDelivered
                        ? "bg-emerald-600"
                        : "bg-espresso"
                      : "bg-champagne"
                  }`}
                />
              )}

              <span
                className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${
                  isCompleted
                    ? isDelivered
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-espresso bg-espresso text-gold"
                    : isCurrent
                      ? "border-gold bg-white text-gold-dark ring-4 ring-gold/20"
                      : "border-champagne bg-white text-taupe/55"
                }`}
              >
                {isCompleted ? (
                  <Check className="size-3.5 stroke-[2.5]" />
                ) : (
                  <Icon className="size-3.5" />
                )}
              </span>

              <div className="pt-1">
                <p
                  className={`text-xs ${
                    isCompleted || isCurrent
                      ? "font-semibold text-espresso"
                      : "font-medium text-taupe/70"
                  }`}
                >
                  {label}
                  {isCurrent && (
                    <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-dark">
                      Current
                    </span>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Active Stage Summary */}
      {activeMeta && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
            isDelivered
              ? "border border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border border-champagne bg-cream/60 text-espresso/85"
          }`}
        >
          <span
            className={`inline-block size-2 shrink-0 rounded-full ${
              isDelivered ? "bg-emerald-600" : "bg-gold"
            }`}
          />
          <span>
            <strong className="font-semibold">{activeMeta.label}:</strong>{" "}
            {activeMeta.description}
          </span>
        </div>
      )}
    </div>
  );
}