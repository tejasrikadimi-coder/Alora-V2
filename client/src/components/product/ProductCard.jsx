import { useEffect, useRef, useState } from "react";
import { Check, Heart, ShoppingBag, Sparkles, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";
import { formatCurrency } from "../../utils/currency.js";

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white"
    >
      <div className="aspect-square w-full animate-pulse bg-stone-200/70" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-20 animate-pulse rounded-full bg-stone-200/70" />
        <div className="h-4 w-3/4 animate-pulse rounded-full bg-stone-200/80" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-5 w-24 animate-pulse rounded-full bg-stone-200/80" />
          <div className="h-9 w-24 animate-pulse rounded-full bg-stone-200/70" />
        </div>
      </div>
    </div>
  );
}

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const wishlist = useWishlist();

  const [added, setAdded] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const productLink = `/products/${product.slug || product.id}`;
  const stockCount = typeof product.stock === "number" ? product.stock : 0;
  const isOutOfStock = product.inStock === false || stockCount <= 0;
  const isLowStock = !isOutOfStock && stockCount <= 5;
  const reviewCount = Number(product.reviewCount) || 0;
  const averageRating = Number(product.averageRating) || 0;

  const wishlisted = wishlist.isWishlisted
    ? wishlist.isWishlisted(product.id)
    : Boolean(
        wishlist.items?.some(
          (entry) =>
            entry.id === product.id ||
            entry.productId === product.id ||
            entry.product?.id === product.id
        )
      );

  async function handleToggleWishlist(event) {
    event.preventDefault();
    event.stopPropagation();
    if (wishlistBusy) return;

    setWishlistBusy(true);
    try {
      await wishlist.toggleItem({
        ...product,
        productId: product.id,
      });
    } catch {
      // Keep card quiet on transient toggle errors
    } finally {
      setWishlistBusy(false);
    }
  }

  async function handleAddToCart(event) {
    event.preventDefault();
    event.stopPropagation();
    if (isOutOfStock || cartBusy) return;

    setCartBusy(true);
    try {
      await addItem({
        ...product,
        productId: product.id,
        quantity: 1,
      });
      setAdded(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setAdded(false), 1500);
    } catch {
      // Handled safely without unhandled rejection
    } finally {
      setCartBusy(false);
    }
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition-shadow duration-200 hover:shadow-md">
      <Link to={productLink} className="relative block aspect-square overflow-hidden bg-stone-100">
        {product.imageUrl ? (
          <img
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 text-stone-400"
            aria-label="Product image unavailable"
          >
            <Sparkles className="size-7" />
            <span className="text-xs tracking-wide uppercase">Alora</span>
          </div>
        )}

        {/* Stock Status Badges */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {isOutOfStock ? (
            <span className="rounded-full bg-[#29231f]/90 px-2.5 py-1 text-[11px] font-medium text-white">
              Out of stock
            </span>
          ) : isLowStock ? (
            <span className="rounded-full bg-amber-100/95 px-2.5 py-1 text-[11px] font-medium text-amber-900">
              Only {stockCount} left
            </span>
          ) : null}
        </div>

        {/* Wishlist Toggle */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          disabled={wishlistBusy}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={wishlisted}
          className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-xs backdrop-blur-xs transition-colors hover:bg-white hover:text-amber-900 disabled:opacity-60"
        >
          <Heart
            className={`size-4 transition-colors ${
              wishlisted ? "fill-amber-800 text-amber-800" : ""
            }`}
          />
        </button>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-medium uppercase tracking-wider text-amber-900/80">
            {product.category || "Handcrafted Jewelry"}
          </span>

          {reviewCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-stone-700">
              <Star className="size-3.5 fill-amber-500 text-amber-500" />
              {averageRating.toFixed(1)}
              <span className="text-stone-400">({reviewCount})</span>
            </span>
          )}
        </div>

        <Link
          to={productLink}
          className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-[#29231f] transition-colors hover:text-amber-900"
        >
          {product.name}
        </Link>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <p className="text-base font-semibold text-[#29231f]">
            {formatCurrency(product.price ?? 0)}
          </p>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock || cartBusy}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
              isOutOfStock
                ? "cursor-not-allowed bg-stone-100 text-stone-400"
                : added
                  ? "bg-emerald-700 text-white"
                  : "bg-[#29231f] text-white hover:bg-amber-900"
            }`}
          >
            {isOutOfStock ? (
              "Sold out"
            ) : added ? (
              <>
                <Check className="size-3.5" /> Added
              </>
            ) : (
              <>
                <ShoppingBag className="size-3.5" /> Add
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}