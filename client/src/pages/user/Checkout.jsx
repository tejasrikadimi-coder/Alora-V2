import CheckoutSummary from "../../components/order/CheckoutSummary.jsx";
import { useCart } from "../../context/CartContext.jsx";

export default function Checkout() {
  const { items } = useCart();
  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0), 0);
  return <section className="mx-auto max-w-3xl space-y-6 px-6 py-12"><h1 className="text-3xl font-semibold">Checkout</h1><p>Checkout and payment will be enabled when the order API is implemented.</p><CheckoutSummary subtotal={subtotal} /></section>;
}