import { useState } from "react";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Loader from "../../components/common/Loader.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCart } from "../../context/CartContext.jsx";
import { formatCurrency } from "../../utils/currency.js";

export default function Cart() {
  const { isAuthenticated } = useAuth();
  const {
    items,
    totalItems,
    subtotal,
    shippingFee,
    totalAmount,
    freeShippingThreshold,
    freeShippingRemaining,
    freeShippingProgress,
    qualifiesForFreeShipping,
    isLoading,
    error,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [clearing, setClearing] = useState(false);

  async function handleQuantityChange(productId, nextQty) {
    setBusyId(productId);
    try {
      await updateQuantity(productId, nextQty);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(productId) {
    setBusyId(productId);
    try {
      await removeItem(productId);
    } finally {
      setBusyId(null);
    }
  }

  async function handleClearCart() {
    setClearing(true);
    try {
      await clearCart();
    } finally {
      setClearing(false);
    }
  }

  function handleCheckout() {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: { pathname: "/checkout" } } });
      return;
    }
    navigate("/checkout");
  }

  if (isLoading && items.length === 0) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Loader label="Loading your shopping bag..." />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-900">
            Alora Bag
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#29231f]">
            Your cart{" "}
            {totalItems > 0 && (
              <span className="text-lg font-normal text-stone-500">
                ({totalItems} {totalItems === 1 ? "item" : "items"})
              </span>
            )}
          </h1>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            disabled={clearing}
            onClick={handleClearCart}
            className="text-xs font-medium text-stone-500 underline underline-offset-4 hover:text-red-700 disabled:opacity-50"
          >
            {clearing ? "Clearing..." : "Clear cart"}
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <ShoppingBag className="size-10 text-stone-300" />
          <h2 className="mt-4 text-lg font-semibold text-[#29231f]">
            Your cart is empty
          </h2>
          <p className="mt-1 max-w-sm text-sm text-stone-500">
            Explore handcrafted necklaces, earrings, and rings made in small batches.
          </p>
          <Link
            to="/collections"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#29231f] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-900"
          >
            Browse collections <ArrowRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
          {/* Left Column: Free-Shipping Bar + Cart Items */}
          <div className="space-y-4">
            {/* Free-Shipping Progress Bar (₹999 target) */}
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#29231f]">
                <Truck
                  className={`size-5 shrink-0 ${
                    qualifiesForFreeShipping ? "text-emerald-700" : "text-amber-800"
                  }`}
                />
                {qualifiesForFreeShipping ? (
                  <span className="text-emerald-800">
                    You unlocked <strong>free shipping</strong> on this order!
                  </span>
                ) : (
                  <span>
                    Add{" "}
                    <strong className="text-amber-900">
                      {formatCurrency(freeShippingRemaining)}
                    </strong>{" "}
                    more for free shipping (orders over{" "}
                    {formatCurrency(freeShippingThreshold)}).
                  </span>
                )}
              </div>
              <div
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-stone-200/80"
                role="progressbar"
                aria-valuenow={freeShippingProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    qualifiesForFreeShipping ? "bg-emerald-600" : "bg-amber-800"
                  }`}
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>

            {/* Cart Items List */}
            <div className="divide-y divide-stone-200/80 overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
              {items.map((item) => {
                const productId = item.productId || item.id;
                const isBusy = busyId === productId;
                const atStockMax = item.quantity >= item.availableStock;

                return (
                  <article
                    key={productId}
                    className={`flex gap-4 p-4 sm:p-5 ${isBusy ? "opacity-60" : ""}`}
                  >
                    <Link
                      to={`/products/${item.slug || productId}`}
                      className="size-24 shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:size-28"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-stone-400">
                          <Sparkles className="size-6" />
                        </div>
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/products/${item.slug || productId}`}
                            className="line-clamp-2 text-sm font-medium text-[#29231f] hover:text-amber-900 sm:text-base"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-0.5 text-sm text-stone-500">
                            {formatCurrency(item.unitPrice)} each
                          </p>
                          {!item.inStock && (
                            <p className="mt-1 text-xs font-medium text-red-600">
                              Currently out of stock
                            </p>
                          )}
                          {item.exceedsStock && item.inStock && (
                            <p className="mt-1 text-xs font-medium text-amber-800">
                              Only {item.availableStock} left in stock
                            </p>
                          )}
                        </div>

                        <p className="shrink-0 text-sm font-semibold text-[#29231f] sm:text-base">
                          {formatCurrency(item.lineTotal)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {/* Quantity Controls */}
                        <div className="inline-flex items-center rounded-full border border-stone-300 bg-stone-50">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleQuantityChange(productId, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="flex size-8 items-center justify-center rounded-l-full text-stone-700 hover:bg-stone-200/70 disabled:opacity-40"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="min-w-[32px] text-center text-sm font-medium text-[#29231f]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy || atStockMax}
                            onClick={() =>
                              handleQuantityChange(productId, item.quantity + 1)
                            }
                            aria-label={`Increase quantity of ${item.name}`}
                            className="flex size-8 items-center justify-center rounded-r-full text-stone-700 hover:bg-stone-200/70 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRemove(productId)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-red-700 disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Right Column: Order Summary */}
          <aside className="rounded-2xl border border-stone-200/80 bg-white p-5 lg:sticky lg:top-24 sm:p-6">
            <h2 className="text-base font-semibold text-[#29231f]">
              Order summary
            </h2>

            <dl className="mt-4 space-y-3 border-b border-stone-200/80 pb-4 text-sm">
              <div className="flex justify-between text-stone-600">
                <dt>Subtotal ({totalItems} items)</dt>
                <dd className="font-medium text-[#29231f]">
                  {formatCurrency(subtotal)}
                </dd>
              </div>
              <div className="flex justify-between text-stone-600">
                <dt>Shipping</dt>
                <dd
                  className={
                    shippingFee === 0
                      ? "font-medium text-emerald-700"
                      : "font-medium text-[#29231f]"
                  }
                >
                  {shippingFee === 0 ? "Free" : formatCurrency(shippingFee)}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-between py-4 text-base font-semibold text-[#29231f]">
              <span>Total</span>
              <span>{formatCurrency(totalAmount)}</span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#29231f] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-amber-900"
            >
              {isAuthenticated ? "Proceed to checkout" : "Sign in to checkout"}
              <ArrowRight className="size-4" />
            </button>

            <Link
              to="/collections"
              className="mt-3 block text-center text-xs font-medium text-stone-600 underline underline-offset-4 hover:text-[#29231f]"
            >
              Continue shopping
            </Link>
          </aside>
        </div>
      )}
    </section>
  );
}