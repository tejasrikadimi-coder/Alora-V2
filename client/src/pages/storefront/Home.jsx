import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  Gem,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import { getProducts } from "../../api/productApi.js";
import { formatCurrency } from "../../utils/currency.js";

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=1400";
const CUSTOM_BANNER_IMAGE =
  "https://images.unsplash.com/photo-1601121141799-c70a1871976b?w=1200";

const FEATURED_CATEGORIES = [
  {
    name: "Necklaces",
    subtitle: "Chokers, layered harams & festive pieces",
    imageUrl:
      "https://images.unsplash.com/photo-1601121141799-c70a1871976b?w=800",
  },
  {
    name: "Earrings",
    subtitle: "Filigree jhumkas & chandbali drops",
    imageUrl:
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800",
  },
  {
    name: "Rings",
    subtitle: "Hammered silver bands & gemstone accents",
    imageUrl:
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800",
  },
  {
    name: "Bracelets",
    subtitle: "Delicate links & charm-detailed cuffs",
    imageUrl:
      "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=800",
  },
];

const QUICK_SEARCH_TERMS = ["Kundan", "Jhumkas", "Silver Ring", "Temple Haram"];

const BRAND_PILLARS = [
  {
    icon: Gem,
    title: "Hand-Finished Craft",
    text: "Small-batch pieces assembled, set, and inspected by hand before packing.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    text: "Pay via Razorpay (UPI, cards, netbanking) or choose Cash on Delivery.",
  },
  {
    icon: Truck,
    title: "6-Stage Tracking",
    text: "Follow every order from Placed and Crafting to Out for Delivery.",
  },
  {
    icon: Clock,
    title: "Email Updates",
    text: "Automatic confirmation and shipping updates straight to your inbox.",
  },
];

function extractProductsList(responseData) {
  if (Array.isArray(responseData?.data?.products)) return responseData.data.products;
  if (Array.isArray(responseData?.products)) return responseData.products;
  if (Array.isArray(responseData?.data)) return responseData.data;
  if (Array.isArray(responseData)) return responseData;
  return [];
}

function stripCategoryPrefix(description) {
  if (!description) return "";
  return String(description).replace(/^Category:\s*[^|]+\|\s*/i, "").trim();
}

export default function Home() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [brokenImages, setBrokenImages] = useState({});

  const loadNewArrivals = () => {
    setLoading(true);
    setError("");
    getProducts({ sort: "newest", limit: 6 })
      .then((res) => {
        setProducts(extractProductsList(res?.data));
      })
      .catch(() => {
        setError("Could not load new arrivals right now. Please try again.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    loadNewArrivals();
  }, []);

  const categoriesWithLiveImages = useMemo(() => {
    return FEATURED_CATEGORIES.map((cat) => {
      const matchingProducts = products.filter(
        (p) => String(p.category || "").toLowerCase() === cat.name.toLowerCase()
      );
      return {
        ...cat,
        count: matchingProducts.length,
        liveImage: matchingProducts.find((p) => p.imageUrl)?.imageUrl || cat.imageUrl,
      };
    });
  }, [products]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      navigate("/collections");
      return;
    }
    navigate(`/collections?search=${encodeURIComponent(trimmed)}`);
  };

  const handleImageError = (key) => {
    setBrokenImages((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <div className="bg-ivory text-espresso">
      {/* 1. Luxury Hero Banner */}
      <section className="relative overflow-hidden bg-espresso text-ivory">
        {!brokenImages.hero && (
          <img
            src={HERO_IMAGE}
            alt="Handcrafted Alora Kundan and pearl jewelry"
            onError={() => handleImageError("hero")}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-35"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(105deg, rgba(34,28,24,0.94) 0%, rgba(34,28,24,0.78) 55%, rgba(34,28,24,0.48) 100%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-6 py-20 md:py-28">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-ivory/10 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-gold backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Handcrafted in Small Batches
            </span>

            <h1 className="mt-6 font-serif text-5xl font-semibold leading-[1.08] tracking-tight text-ivory sm:text-6xl lg:text-7xl">
              Heirloom grace, made for today.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ivory/80 sm:text-lg">
              Discover hand-set Kundan chokers, filigree jhumkas, sterling silver rings, and
              bespoke bridal creations designed to be worn, gifted, and treasured.
            </p>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/collections"
                className="inline-flex items-center gap-2 rounded-full bg-gold px-7 py-3.5 text-sm font-semibold tracking-wide text-espresso transition hover:bg-[#c59b4f]"
              >
                Explore Collections
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact#inquiry"
                className="inline-flex items-center gap-2 rounded-full border border-ivory/40 bg-transparent px-7 py-3.5 text-sm font-medium tracking-wide text-ivory transition hover:border-gold hover:text-gold"
              >
                Request Custom Piece
              </Link>
            </div>

            {/* Search Bar Redirect */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-10 max-w-xl"
              role="search"
              aria-label="Search Alora jewelry"
            >
              <div className="flex flex-col gap-2 rounded-2xl border border-ivory/25 bg-ivory p-2 shadow-xl sm:flex-row sm:items-center sm:rounded-full">
                <div className="flex flex-1 items-center gap-3 px-3 py-1.5">
                  <Search className="h-4 w-4 shrink-0 text-taupe" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search Kundan, jhumkas, silver rings..."
                    className="w-full bg-transparent text-sm text-espresso placeholder:text-taupe/70 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-espresso px-6 py-2.5 text-sm font-medium text-ivory transition hover:bg-espresso/90 sm:rounded-full"
                >
                  Search
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ivory/75">
                <span className="text-ivory/55">Popular:</span>
                {QUICK_SEARCH_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => navigate(`/collections?search=${encodeURIComponent(term)}`)}
                    className="cursor-pointer rounded-full border border-ivory/20 px-3 py-1 transition hover:border-gold hover:text-gold"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* 2. Featured Categories Grid */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
              Curated Edit
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold tracking-tight text-espresso">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/collections"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gold-dark transition hover:text-espresso"
          >
            View all collections
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categoriesWithLiveImages.map((cat) => (
            <Link
              key={cat.name}
              to={`/collections?category=${encodeURIComponent(cat.name)}`}
              className="group relative overflow-hidden rounded-2xl border border-champagne bg-cream shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-md"
            >
              <div className="aspect-[4/5] w-full overflow-hidden bg-cream">
                {!brokenImages[`cat-${cat.name}`] ? (
                  <img
                    src={cat.liveImage}
                    alt={cat.name}
                    onError={() => handleImageError(`cat-${cat.name}`)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-cream to-champagne text-gold-dark">
                    <Gem className="h-10 w-10" />
                  </div>
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(34,28,24,0.88) 0%, rgba(34,28,24,0.22) 45%, rgba(34,28,24,0) 75%)",
                  }}
                />
              </div>

              <div className="absolute inset-x-0 bottom-0 p-5 text-ivory">
                <h3 className="font-serif text-2xl font-semibold tracking-wide">
                  {cat.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ivory/80">{cat.subtitle}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-gold">
                  Browse
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. New Arrivals Grid */}
      <section className="border-y border-champagne bg-cream/60 py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
                Fresh From the Studio
              </p>
              <h2 className="mt-2 font-serif text-4xl font-semibold tracking-tight text-espresso">
                New Arrivals
              </h2>
            </div>
            <Link
              to="/collections"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gold-dark transition hover:text-espresso"
            >
              Explore full catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading && (
            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-2xl border border-champagne bg-white"
                >
                  <div className="aspect-square animate-pulse bg-champagne/60" />
                  <div className="space-y-3 p-5">
                    <div className="h-3 w-20 animate-pulse rounded bg-champagne/70" />
                    <div className="h-5 w-3/4 animate-pulse rounded bg-champagne/70" />
                    <div className="h-4 w-1/3 animate-pulse rounded bg-champagne/70" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="mt-9 rounded-2xl border border-champagne bg-white p-8 text-center">
              <p className="text-sm text-taupe">{error}</p>
              <button
                type="button"
                onClick={loadNewArrivals}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full border border-espresso px-5 py-2 text-sm font-medium text-espresso transition hover:bg-espresso hover:text-ivory"
              >
                <RotateCcw className="h-4 w-4" />
                Retry
              </button>
            </div>
          )}

          {!loading && !error && products.length === 0 && (
            <div className="mt-9 rounded-2xl border border-champagne bg-white p-10 text-center">
              <p className="font-serif text-2xl text-espresso">New pieces are arriving soon.</p>
              <p className="mt-2 text-sm text-taupe">
                Have something special in mind? Request a bespoke design crafted for your occasion.
              </p>
              <Link
                to="/contact#inquiry"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-medium text-ivory transition hover:bg-espresso/90"
              >
                Start a custom request
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          {!loading && !error && products.length > 0 && (
            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const detailPath = `/products/${product.slug || product.id}`;
                const cleanDesc = stripCategoryPrefix(product.description);
                const imgKey = `prod-${product.id}`;
                const inStock = product.inStock ?? Number(product.stock || 0) > 0;
                const lowStock = inStock && Number(product.stock || 0) <= 5;

                return (
                  <article
                    key={product.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-champagne bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-md"
                  >
                    <Link to={detailPath} className="relative block aspect-square overflow-hidden bg-cream">
                      {product.imageUrl && !brokenImages[imgKey] ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          onError={() => handleImageError(imgKey)}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-cream to-champagne text-gold-dark">
                          <Gem className="h-10 w-10" />
                        </div>
                      )}

                      <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-ivory/92 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-espresso shadow-xs">
                          {product.category || "Handcrafted"}
                        </span>
                      </div>

                      {!inStock && (
                        <span className="absolute right-3 top-3 rounded-full bg-espresso/85 px-3 py-1 text-[11px] font-medium text-ivory">
                          Sold out
                        </span>
                      )}
                      {lowStock && (
                        <span className="absolute right-3 top-3 rounded-full bg-gold-dark px-3 py-1 text-[11px] font-medium text-ivory">
                          Only {product.stock} left
                        </span>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif text-2xl font-semibold leading-snug text-espresso">
                          <Link to={detailPath} className="transition hover:text-gold-dark">
                            {product.name}
                          </Link>
                        </h3>
                      </div>

                      {cleanDesc && (
                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-taupe">
                          {cleanDesc}
                        </p>
                      )}

                      <div className="mt-auto flex items-center justify-between pt-5">
                        <div>
                          <p className="text-lg font-semibold text-espresso">
                            {formatCurrency(product.price ?? 0)}
                          </p>
                          {Number(product.reviewCount || 0) > 0 && (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-taupe">
                              <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                              {Number(product.averageRating).toFixed(1)} ({product.reviewCount})
                            </p>
                          )}
                        </div>

                        <Link
                          to={detailPath}
                          className="inline-flex items-center gap-1.5 rounded-full border border-espresso/20 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-espresso transition hover:border-espresso hover:bg-espresso hover:text-ivory"
                        >
                          View piece
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Craftsmanship Promise Strip */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BRAND_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-champagne bg-white p-6"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-cream text-gold-dark">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-serif text-xl font-semibold text-espresso">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-taupe">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Custom Jewelry & Brand Story Banner */}
      <section className="mx-auto max-w-6xl px-6 pb-8">
        <div className="grid overflow-hidden rounded-3xl border border-champagne bg-espresso text-ivory lg:grid-cols-2">
          <div className="relative min-h-[260px] lg:min-h-[380px]">
            {!brokenImages.custom ? (
              <img
                src={CUSTOM_BANNER_IMAGE}
                alt="Bespoke gold-plated temple necklace craftsmanship"
                onError={() => handleImageError("custom")}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-espresso to-gold-dark/40">
                <Sparkles className="h-12 w-12 text-gold" />
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center p-8 sm:p-12">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
              Bespoke Atelier
            </p>
            <h2 className="mt-3 font-serif text-4xl font-semibold leading-tight text-ivory">
              Designing for a wedding, milestone, or gift?
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ivory/80 sm:text-base">
              Share your jewelry type, preferred finish, budget, and an optional reference photo.
              Our team reviews every custom inquiry personally and responds with crafting
              options and timelines.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/contact#inquiry"
                className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-espresso transition hover:bg-[#c59b4f]"
              >
                Submit Custom Inquiry
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-full border border-ivory/35 px-6 py-3 text-sm font-medium text-ivory transition hover:border-gold hover:text-gold"
              >
                Read Our Story
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}