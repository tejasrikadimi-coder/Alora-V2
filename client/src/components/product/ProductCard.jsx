import { Link } from "react-router-dom";
import { formatCurrency } from "../../utils/currency.js";

export default function ProductCard({ product }) {
  return (
    <article className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      {product.imageUrl ? (
        <img className="aspect-square w-full object-cover" src={product.imageUrl} alt={product.name} />
      ) : (
        <div className="aspect-square bg-stone-100" aria-label="Product image unavailable" />
      )}
      <div className="p-4">
        <h2 className="font-medium">{product.name}</h2>
        <p className="mt-1 text-stone-600">{formatCurrency(product.price ?? 0)}</p>
        {product.id && <Link className="mt-3 inline-block underline" to={`/products/${product.id}`}>View item</Link>}
      </div>
    </article>
  );
}
