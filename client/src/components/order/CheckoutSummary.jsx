import { ShieldCheck, Sparkles, Truck } from "lucide-react";
import { formatCurrency } from "../../utils/currency.js";

export default function CheckoutSummary({
  items = [],
  subtotal = 0,
  shipping = 0,
  total = null,
  paymentMethod = "RAZORPAY",
}) {
  const computedTotal = total !== null ? Number(total) : Number(subtotal) + Number(shipping);
  const totalCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  return (
    <section className="rounded-3xl border border-champagne bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between border-b border-champagne/70 pb-4">
        <h2 className="font-serif text-2xl font-semibold text-espresso">
          Order Summary
        </h2>
        <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-taupe">
          {totalCount} {totalCount === 1 ? "item" : "items"}
        </span>
      </div>

      {/* Itemized list */}
      {items.length > 0 && (
        <ul className="max-h-72 divide-y divide-champagne/60 overflow-y-auto py-2 pr-1">
          {items.map((item) => {
            const productId = item.productId || item.id;
            const qty = Number(item.quantity) || 1;
            const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
            const lineTotal = Number(item.lineTotal ?? unitPrice * qty);

            return (
              <li key={productId} className="flex items-center gap-3.5 py-3">
                <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-champagne/70 bg-cream/60">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-taupe">
                      <Sparkles className="size-4" />
                    </div>
                  )}
                  <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-espresso text-[10px] font-semibold text-ivory">
                    {qty}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-espresso">{item.name}</p>
                  <p className="text-xs text-taupe">
                    {formatCurrency(unitPrice)} × {qty}
                  </p>
                </div>

                <p className="shrink-0 text-sm font-semibold text-espresso">
                  {formatCurrency(lineTotal)}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {/* Totals */}
      <dl className="mt-2 space-y-2.5 border-t border-champagne/70 pt-4 text-sm">
        <div className="flex justify-between text-taupe">
          <dt>Subtotal</dt>
          <dd className="font-medium text-espresso">{formatCurrency(subtotal)}</dd>
        </div>

        <div className="flex justify-between text-taupe">
          <dt>Shipping</dt>
          <dd className={shipping === 0 ? "font-semibold text-emerald-700" : "font-medium text-espresso"}>
            {shipping === 0 ? "Free" : formatCurrency(shipping)}
          </dd>
        </div>

        <div className="flex justify-between text-taupe">
          <dt>Payment Mode</dt>
          <dd className="font-medium text-espresso">
            {paymentMethod === "COD" ? "Cash on Delivery" : "Razorpay Online"}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex items-center justify-between border-t border-champagne pt-4">
        <span className="text-base font-semibold text-espresso">Total Payable</span>
        <span className="text-xl font-semibold text-espresso">
          {formatCurrency(computedTotal)}
        </span>
      </div>

      {/* Trust notes */}
      <div className="mt-5 space-y-2 rounded-2xl bg-cream/60 p-3.5 text-xs text-taupe">
        <p className="flex items-center gap-2">
          <Truck className="size-4 shrink-0 text-gold-dark" />
          Free insured delivery on orders above ₹999.
        </p>
        <p className="flex items-center gap-2">
          <ShieldCheck className="size-4 shrink-0 text-gold-dark" />
          Payments are securely verified by Razorpay HMAC signatures.
        </p>
      </div>
    </section>
  );
}