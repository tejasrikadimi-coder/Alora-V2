import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Gem,
  Heart,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  Zap,
} from "lucide-react";
import { getProduct, getProducts } from "../../api/productApi.js";
import ImageGallery from "../../components/product/ImageGallery.jsx";
import ReviewList from "../../components/product/ReviewList.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCart } from "../../context/CartContext.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";
import { formatCurrency } from "../../utils/currency.js";

const LOW_STOCK_THRESHOLD = 5;

const ACCORDION_ITEMS = [
  {
    id: "shipping",
    title: "Shipping & 6-Stage Tracking",
    icon: Truck,
    paragraphs: [
      "Every order moves through six tracked milestones: Placed, Confirmed, Crafting, Shipped, Out for Delivery, and Delivered.",
      "Automated email updates are sent at key order stages (including tracking details once dispatched). Shipping fees and final totals are shown clearly at checkout.",
    ],
  },
  {
    id: "returns",
    title: "Returns & Cancellations",
    icon: RotateCcw,
    paragraphs: [
      "Standard orders can be cancelled prior to shipment from your order history or by reaching out to our team. Prepaid cancellations are refunded manually back to the original payment method after gateway verification.",
      "Because each piece is hand-finished in small batches, minor variations in stone shade, enamel texture, or pearl placement are natural marks of artisan work. Contact us promptly if an item arrives damaged in transit.",
    ],
  },
  {
    id: "care",
    title: "Jewelry Care",
    icon: Sparkles,
    paragraphs: [
      "Apply perfumes, lotions, and hairsprays before wearing your jewelry to preserve plating and pearl lustre.",
      "Wipe gently with a soft dry cotton cloth after use, avoid water or harsh cleaners, and store each piece separately in an airtight pouch away from direct sunlight.",
    ],
  },
];

function stripCategoryPrefix(description) {
  if (!description) return "";
  return String(description).replace(/^Category:\s*[^|]+\|\s*/i, "").trim();
}

function extractProductsList(responseData) {
  if (Array.isArray(responseData?.data?.products)) return responseData.data.products;
  if (Array.isArray(responseData?.products)) return responseData.products;
  if (Array.isArray(responseData?.data)) return responseData.data;
  if (Array.isArray(responseData)) return responseData;
  return [];
}

function AccordionItem({ item, isOpen, onToggle }) {
  const Icon = item.icon;
  return (
    <div className="border-b border-champagne last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={`panel-${item.id}`}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left transition hover:text-gold-dark"
      >
        <span className="flex items-center gap-3 text-sm font-semibold text-espresso">
          <Icon className="h-4 w-4 text-gold-dark" />
          {item.title}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-taupe transition-transform duration-200 ${
            isOpen ? "rotate-180 text-gold-dark" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={`panel-${item.id}`}
          role="region"
          className="space-y-2.5 pb-5 pl-7 text-sm leading-relaxed text-taupe"
        >
          {item.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const auth = useAuth();
  const user = auth?.user || null;
  const isAuthenticated = Boolean(auth?.isAuthenticated ?? user);
  const { items: cartItems = [], addItem } = useCart();
  const { items: wishlistItems = [], toggleItem } = useWishlist();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState("shipping");
  const [cartFeedback, setCartFeedback] = useState("");
  const [brokenRelated, setBrokenRelated] = useState({});

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    setNotFound(false);
    setCartFeedback("");

    try {
      const response = await getProduct(id);
      const payload = response?.data?.data ?? response?.data ?? {};
      const loadedProduct = payload.product ?? (payload.id ? payload : null);

      if (!loadedProduct) {
        setNotFound(true);
        setProduct(null);
        setRelatedProducts([]);
        return;
      }

      setProduct(loadedProduct);
      setQuantity(1);

      if (Array.isArray(payload.relatedProducts) && payload.relatedProducts.length > 0) {
        setRelatedProducts(payload.relatedProducts);
      } else {
        getProducts({ category: loadedProduct.category, limit: 5 })
          .then((relRes) => {
            const list = extractProductsList(relRes?.data).filter(
              (item) => item.id !== loadedProduct.id
            );
            setRelatedProducts(list.slice(0, 4));
          })
          .catch(() => setRelatedProducts([]));
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 404) {
        // Fallback when navigated via product.id instead of product.slug
        try {
          const listRes = await getProducts({ limit: 50 });
          const allProducts = extractProductsList(listRes?.data);
          const match = allProducts.find(
            (entry) => entry.id === id || entry.slug === id
          );

          if (match?.slug && match.slug !== id) {
            navigate(`/products/${encodeURIComponent(match.slug)}`, { replace: true });
            return;
          }
        } catch {
          // Fall through to notFound state below
        }

        setNotFound(true);
        setProduct(null);
        setRelatedProducts([]);
      } else {
        setError("Could not load this piece right now. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    loadProduct();
  }, [loadProduct]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list = [];
    if (Array.isArray(product.images)) list.push(...product.images);
    if (product.imageUrl) list.push(product.imageUrl);
    return list;
  }, [product]);

  const stockCount = Math.max(0, Number(product?.stock ?? 0));
  const inStock = Boolean(product?.inStock ?? stockCount > 0) && stockCount > 0;
  const isLowStock = inStock && stockCount <= LOW_STOCK_THRESHOLD;

  const isWishlisted = useMemo(() => {
    if (!product) return false;
    return wishlistItems.some(
      (entry) => entry.id === product.id || entry.productId === product.id
    );
  }, [wishlistItems, product]);

  const isInCart = useMemo(() => {
    if (!product) return false;
    return cartItems.some(
      (entry) => entry.id === product.id || entry.productId === product.id
    );
  }, [cartItems, product]);

  const buildCartPayload = () => ({
    id: product.id,
    productId: product.id,
    slug: product.slug,
    name: product.name,
    price: Number(product.price ?? 0),
    imageUrl: product.imageUrl || null,
    category: product.category || "Handcrafted Jewelry",
    stock: stockCount,
    quantity,
  });

  const handleAddToCart = () => {
    if (!product || !inStock) return;
    addItem(buildCartPayload());
    setCartFeedback("Added to your bag");
    window.setTimeout(() => setCartFeedback(""), 2400);
  };

  const handleBuyNow = () => {
    if (!product || !inStock) return;
    if (!isInCart) {
      addItem(buildCartPayload());
    }
    navigate("/checkout");
  };

  const handleToggleWishlist = () => {
    if (!product) return;
    toggleItem({
      id: product.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: Number(product.price ?? 0),
      imageUrl: product.imageUrl || null,
      category: product.category || "Handcrafted Jewelry",
      stock: stockCount,
    });
  };

  const handleReviewSubmitted = (newReview) => {
    setProduct((prev) => {
      if (!prev) return prev;
      const existing = Array.isArray(prev.reviews) ? prev.reviews : [];
      const nextReviews = [
        newReview,
        ...existing.filter((entry) => entry.id !== newReview.id),
      ];
      const nextCount = nextReviews.length;
      const nextAvg =
        nextCount > 0
          ? Number(
              (
                nextReviews.reduce((sum, entry) => sum + Number(entry.rating || 0), 0) /
                nextCount
              ).toFixed(1)
            )
          : 0;

      return {
        ...prev,
        reviews: nextReviews,
        reviewCount: nextCount,
        averageRating: nextAvg,
      };
    });
  };

  if (loading) {
    return (
      <div className="bg-ivory">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="h-4 w-56 animate-pulse rounded bg-champagne/60" />
          <div className="mt-8 grid gap-10 lg:grid-cols-12">
            <div className="aspect-square animate-pulse rounded-3xl bg-champagne/60 lg:col-span-6" />
            <div className="space-y-5 lg:col-span-6">
              <div className="h-4 w-28 animate-pulse rounded bg-champagne/60" />
              <div className="h-12 w-3/4 animate-pulse rounded bg-champagne/70" />
              <div className="h-8 w-36 animate-pulse rounded bg-champagne/60" />
              <div className="h-24 w-full animate-pulse rounded bg-champagne/50" />
              <div className="h-12 w-full animate-pulse rounded-full bg-champagne/60" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="bg-ivory px-6 py-20 text-center text-espresso">
        <div className="mx-auto max-w-md rounded-3xl border border-champagne bg-white p-10">
          <Gem className="mx-auto h-10 w-10 text-gold-dark" />
          <h1 className="mt-4 font-serif text-4xl font-semibold">Piece not found</h1>
          <p className="mt-2 text-sm text-taupe">
            This item may have been removed or is no longer available in our catalog.
          </p>
          <Link
            to="/collections"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-espresso px-6 py-3 text-sm font-medium text-ivory transition hover:bg-espresso/90"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Collections
          </Link>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="bg-ivory px-6 py-20 text-center text-espresso">
        <div className="mx-auto max-w-md rounded-3xl border border-champagne bg-white p-10">
          <AlertCircle className="mx-auto h-10 w-10 text-gold-dark" />
          <h1 className="mt-4 font-serif text-3xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm text-taupe">{error}</p>
          <button
            type="button"
            onClick={loadProduct}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full border border-espresso px-6 py-2.5 text-sm font-medium text-espresso transition hover:bg-espresso hover:text-ivory"
          >
            <RotateCcw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const cleanDescription = stripCategoryPrefix(product.description);
  const categoryName = product.category || "Handcrafted Jewelry";
  const reviews = Array.isArray(product.reviews) ? product.reviews : [];
  const reviewCount = Number(product.reviewCount ?? reviews.length);
  const averageRating = Number(product.averageRating ?? 0);

  return (
    <div className="bg-ivory text-espresso">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-6 pt-8 text-xs text-taupe"
      >
        <Link className="transition hover:text-espresso" to="/">
          Home
        </Link>
        <span>/</span>
        <Link className="transition hover:text-espresso" to="/collections">
          Collections
        </Link>
        <span>/</span>
        <Link
          className="transition hover:text-espresso"
          to={`/collections?category=${encodeURIComponent(categoryName)}`}
        >
          {categoryName}
        </Link>
        <span>/</span>
        <span className="truncate font-medium text-espresso">{product.name}</span>
      </nav>

      {/* Main Product Section */}
      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-8 md:py-12 lg:grid-cols-12 lg:gap-12">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-6">
          <div className="lg:sticky lg:top-8">
            <ImageGallery images={galleryImages} name={product.name} />
          </div>
        </div>

        {/* Right: Product Info, Stock, Actions & Accordions */}
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={`/collections?category=${encodeURIComponent(categoryName)}`}
              className="rounded-full border border-champagne bg-cream px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-dark transition hover:border-gold-dark"
            >
              {categoryName}
            </Link>

            {!inStock && (
              <span className="rounded-full bg-espresso px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory">
                Sold out
              </span>
            )}
            {isLowStock && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-[11px] font-semibold text-amber-900">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                Only {stockCount} left
              </span>
            )}
            {inStock && !isLowStock && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-[11px] font-semibold text-emerald-800">
                <PackageCheck className="h-3.5 w-3.5" />
                In stock
              </span>
            )}
          </div>

          <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight text-espresso sm:text-5xl">
            {product.name}
          </h1>

          {/* Price & Rating Anchor */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-champagne pb-5">
            <div>
              <p className="text-3xl font-semibold tracking-tight text-espresso">
                {formatCurrency(product.price ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-taupe">
                Inclusive of hand-finishing &amp; keepsake packaging
              </p>
            </div>

            <a
              href="#reviews"
              className="inline-flex items-center gap-2 rounded-full border border-champagne bg-white px-4 py-2 text-xs font-medium text-espresso transition hover:border-gold-dark"
            >
              <Star
                className={`h-4 w-4 ${
                  reviewCount > 0 ? "fill-gold text-gold" : "text-champagne"
                }`}
              />
              {reviewCount > 0 ? (
                <span>
                  {averageRating.toFixed(1)} ({reviewCount}{" "}
                  {reviewCount === 1 ? "review" : "reviews"})
                </span>
              ) : (
                <span className="text-taupe">No reviews yet</span>
              )}
            </a>
          </div>

          {/* Description */}
          {cleanDescription && (
            <p className="mt-5 text-sm leading-relaxed text-taupe sm:text-base">
              {cleanDescription}
            </p>
          )}

          {/* Low-Stock Urgency Note */}
          {isLowStock && (
            <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-medium text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Only {stockCount} {stockCount === 1 ? "piece" : "pieces"} left in this small
                batch — order soon before it sells out.
              </span>
            </div>
          )}

          {/* Quantity Selector */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-taupe">
                Quantity
              </span>
              {inStock && (
                <span className="text-xs text-taupe">{stockCount} available</span>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center rounded-full border border-champagne bg-white p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  disabled={!inStock || quantity <= 1}
                  aria-label="Decrease quantity"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-espresso transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span
                  aria-live="polite"
                  className="min-w-[2.75rem] text-center text-sm font-semibold text-espresso"
                >
                  {inStock ? quantity : 0}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.min(stockCount, prev + 1))}
                  disabled={!inStock || quantity >= stockCount}
                  aria-label="Increase quantity"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-espresso transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {inStock && quantity > 1 && (
                <span className="text-xs text-taupe">
                  Subtotal:{" "}
                  <strong className="font-semibold text-espresso">
                    {formatCurrency(Number(product.price ?? 0) * quantity)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Primary Actions: Add to Cart, Buy Now, Wishlist */}
          <div className="mt-6 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-espresso px-6 py-3.5 text-sm font-semibold tracking-wide text-ivory transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:bg-espresso/35"
              >
                {cartFeedback ? (
                  <>
                    <Check className="h-4 w-4 text-gold" />
                    {cartFeedback}
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    {inStock ? "Add to Cart" : "Out of Stock"}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                disabled={!inStock}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-semibold tracking-wide text-espresso transition hover:bg-[#c59b4f] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Zap className="h-4 w-4" />
                Buy Now
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleWishlist}
              aria-pressed={isWishlisted}
              className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border px-6 py-3 text-sm font-medium transition ${
                isWishlisted
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : "border-champagne bg-white text-espresso hover:border-gold-dark hover:text-gold-dark"
              }`}
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? "fill-rose-600 text-rose-600" : ""}`} />
              {isWishlisted ? "Saved to Wishlist" : "Save to Wishlist"}
            </button>

            {isInCart && !cartFeedback && (
              <p className="text-center text-xs text-taupe">
                Already in your cart.{" "}
                <Link to="/cart" className="font-semibold text-gold-dark underline">
                  View cart
                </Link>
              </p>
            )}
          </div>

          {/* Trust Micro-Strip */}
          <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl border border-champagne bg-cream/65 p-4 text-center text-xs text-espresso/85">
            <div className="flex flex-col items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-gold-dark" />
              <span>Razorpay &amp; COD</span>
            </div>
            <div className="flex flex-col items-center gap-1.5 border-x border-champagne px-2">
              <Truck className="h-4 w-4 text-gold-dark" />
              <span>6-Stage Tracking</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Gem className="h-4 w-4 text-gold-dark" />
              <span>Small-Batch Craft</span>
            </div>
          </div>

          {/* Shipping / Returns / Care Accordions */}
          <div className="mt-7 rounded-3xl border border-champagne bg-white px-6">
            {ACCORDION_ITEMS.map((item) => (
              <AccordionItem
                key={item.id}
                item={item}
                isOpen={openAccordion === item.id}
                onToggle={() =>
                  setOpenAccordion((prev) => (prev === item.id ? "" : item.id))
                }
              />
            ))}
          </div>

          {/* Custom Request Nudge */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-champagne bg-cream/55 px-5 py-4 text-xs">
            <span className="text-taupe">
              Want a custom finish, length, or bridal pairing?
            </span>
            <Link
              to="/contact#inquiry"
              className="inline-flex items-center gap-1 font-semibold text-gold-dark transition hover:text-espresso"
            >
              Request custom design
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Verified Reviews Section */}
      <section id="reviews" className="border-t border-champagne bg-cream/40 py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
                Verified Feedback
              </p>
              <h2 className="mt-2 font-serif text-4xl font-semibold text-espresso">
                Customer Reviews
              </h2>
            </div>
          </div>

          <ReviewList
            reviews={reviews}
            averageRating={averageRating}
            reviewCount={reviewCount}
            productId={product.id}
            isAuthenticated={isAuthenticated}
            currentUserId={user?.id || null}
            currentUserName={user?.name || ""}
            onReviewSubmitted={handleReviewSubmitted}
          />
        </div>
      </section>

      {/* Related Products Row */}
      {relatedProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
                You May Also Like
              </p>
              <h2 className="mt-2 font-serif text-4xl font-semibold text-espresso">
                Related Pieces
              </h2>
            </div>
            <Link
              to={`/collections?category=${encodeURIComponent(categoryName)}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gold-dark transition hover:text-espresso"
            >
              View {categoryName}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((item) => {
              const target = `/products/${encodeURIComponent(item.slug || item.id)}`;
              const itemInStock = Boolean(item.inStock ?? Number(item.stock || 0) > 0);
              const itemLowStock =
                itemInStock && Number(item.stock || 0) <= LOW_STOCK_THRESHOLD;

              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-champagne bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-md"
                >
                  <Link
                    to={target}
                    className="relative block aspect-square overflow-hidden bg-cream"
                  >
                    {item.imageUrl && !brokenRelated[item.id] ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        onError={() =>
                          setBrokenRelated((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-cream to-champagne text-gold-dark">
                        <Gem className="h-9 w-9" />
                      </div>
                    )}

                    <span className="absolute left-3 top-3 rounded-full bg-ivory/92 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-espresso">
                      {item.category || "Handcrafted"}
                    </span>

                    {!itemInStock && (
                      <span className="absolute right-3 top-3 rounded-full bg-espresso/85 px-2.5 py-1 text-[10px] font-medium text-ivory">
                        Sold out
                      </span>
                    )}
                    {itemLowStock && (
                      <span className="absolute right-3 top-3 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-900">
                        Only {item.stock} left
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-serif text-xl font-semibold leading-snug text-espresso">
                      <Link to={target} className="transition hover:text-gold-dark">
                        {item.name}
                      </Link>
                    </h3>

                    <div className="mt-auto flex items-center justify-between pt-4">
                      <div>
                        <p className="text-base font-semibold text-espresso">
                          {formatCurrency(item.price ?? 0)}
                        </p>
                        {Number(item.reviewCount || 0) > 0 && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-taupe">
                            <Star className="h-3 w-3 fill-gold text-gold" />
                            {Number(item.averageRating).toFixed(1)} ({item.reviewCount})
                          </p>
                        )}
                      </div>

                      <Link
                        to={target}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-champagne text-espresso transition hover:border-espresso hover:bg-espresso hover:text-ivory"
                        aria-label={`View ${item.name}`}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}