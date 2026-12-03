import { formatCurrency } from "../../utils/currency.js";

export default function CheckoutSummary({ subtotal = 0, shipping = 0 }) {
  return (
    <section className="space-y-2 rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
      <div className="flex justify-between"><span>Shipping</span><span>{formatCurrency(shipping)}</span></div>
      <div className="flex justify-between border-t border-stone-200 pt-2 font-semibold"><span>Total</span><span>{formatCurrency(subtotal + shipping)}</span></div>
    </section>
  );
}