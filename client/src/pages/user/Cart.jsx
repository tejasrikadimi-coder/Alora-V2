import { useCart } from "../../context/CartContext.jsx";
import { formatCurrency } from "../../utils/currency.js";

export default function Cart() {
  const { items, removeItem } = useCart();
  const total = items.reduce((sum, item) => sum + Number(item.price || 0), 0);
  return <section className="mx-auto max-w-4xl px-6 py-12"><h1 className="text-3xl font-semibold">Your cart</h1>{items.length === 0 ? <p className="mt-4">Your cart is empty.</p> : <ul className="mt-6 space-y-4">{items.map((item, index) => <li className="flex justify-between" key={`${item.id}-${index}`}><span>{item.name} — {formatCurrency(item.price)}</span><button className="underline" onClick={() => removeItem(item.id)}>Remove</button></li>)}</ul>}<p className="mt-6 font-semibold">Total: {formatCurrency(total)}</p></section>;
}
