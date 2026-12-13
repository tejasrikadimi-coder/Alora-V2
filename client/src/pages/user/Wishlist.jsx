import { useState } from "react";
import { ArrowRight, Heart, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import Loader from "../../components/common/Loader.jsx";
import { useCart } from "../../context/CartContext.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";
import { formatCurrency } from "../../utils/currency.js";

export default function Wishlist() {
  const { items, isLoading, toggleItem } = useWishlist();
  const { addItem } = useCart();
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState("");

  async function handleMoveToCart(item) {
    const productId = item.productId || item.id;
    setBusyId(productId);
    setNotice("");
    try {
      await addItem({
        ...item,
        productId,
        quantity: 1,
        availableStock: item.stock,
      });
      await toggleItem(item);
      setNotice(`Moved "${item.name}" to your cart.`);
    } catch {
      setNotice(`Could not move "${item.name}" to your cart right now.`);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(item) {
    const productId = item.productId || item.id;
    setBusyId(productId);
    try {
      await toggleItem(item);
    } finally {
      setBusyId(null);
    }
  }

  if (isLoading && items.length === 0) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Loader label="Loading your wishlist..." />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-900">
            Saved Pieces
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#29231f]">
            Wishlist{" "}
            {items.length > 0 && (
              <span className="text-lg font-normal text-stone-500">
                ({items.length} {items.length === 1 ? "item" : "items"})
              </span>
            )}
          </h1>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span>{notice}</span>
          <Link to="/cart" className="font-medium underline underline-offset-4">
            View cart
          </Link>
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <Heart className="size-10 text-stone-300" />
          <h2 className="mt-4 text-lg font-semibold text-[#29231f]">
            Your wishlist is empty
          </h2>
          <p className="mt-1 max-w-sm text-sm text-stone-500">
            Tap the heart on any piece you love to save it here for later.
          </p>
          <Link
            to="/collections"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#29231f] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-900"
          >
            Explore collections <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const productId = item.productId || item.id;
            const isOutOfStock = item.inStock === false || item.stock <= 0;
            const isBusy = busyId === productId;

            return (
              <article
                key={productId}
                className={`flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition-shadow hover:shadow-md ${
                  isBusy ? "opacity-60" : ""
                }`}
              >
                <Link
                  to={`/products/${item.slug || productId}`}
                  className="relative block aspect-square overflow-hidden bg-stone-100"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-stone-400">
                      <Sparkles className="size-7" />
                    </div>
                  )}
                  {isOutOfStock && (
                    <span className="absolute left-3 top-3 rounded-full bg-[#29231f]/90 px-2.5 py-1 text-[11px] font-medium text-white">
                      Out of stock
                    </span>
                  )}
                </Link>

                <div className="flex flex-1 flex-col p-4">
                  <Link
                    to={`/products/${item.slug || productId}`}
                    className="line-clamp-2 text-sm font-medium text-[#29231f] hover:text-amber-900"
                  >
                    {item.name}
                  </Link>
                  <p className="mt-1 text-base font-semibold text-[#29231f]">
                    {formatCurrency(item.price)}
                  </p>

                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <button
                      type="button"
                      disabled={isOutOfStock || isBusy}
                      onClick={() => handleMoveToCart(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#29231f] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-900 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
                    >
                      <ShoppingBag className="size-3.5" />
                      {isOutOfStock ? "Out of stock" : "Move to cart"}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRemove(item)}
                      aria-label={`Remove ${item.name} from wishlist`}
                      className="flex size-9 items-center justify-center rounded-full border border-stone-300 text-stone-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}