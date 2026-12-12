import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { getProducts } from "../../api/productApi.js";
import FilterSidebar from "../../components/product/FilterSidebar.jsx";
import ProductCard, {
  ProductCardSkeleton,
} from "../../components/product/ProductCard.jsx";
import { formatCurrency } from "../../utils/currency.js";

const PAGE_LIMIT = 12;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest arrivals" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name_asc", label: "Name: A to Z" },
  { value: "name_desc", label: "Name: Z to A" },
  { value: "oldest", label: "Oldest first" },
];

const VALID_SORT_VALUES = new Set(SORT_OPTIONS.map((option) => option.value));

function validatePriceRange(minVal, maxVal) {
  const hasMin = minVal !== "" && minVal !== null && minVal !== undefined;
  const hasMax = maxVal !== "" && maxVal !== null && maxVal !== undefined;

  const minNum = hasMin ? Number(minVal) : null;
  const maxNum = hasMax ? Number(maxVal) : null;

  if (hasMin && (Number.isNaN(minNum) || minNum < 0)) {
    return "Minimum price must be a non-negative number.";
  }
  if (hasMax && (Number.isNaN(maxNum) || maxNum < 0)) {
    return "Maximum price must be a non-negative number.";
  }
  if (hasMin && hasMax && minNum > maxNum) {
    return "Minimum price cannot exceed maximum price.";
  }
  return "";
}

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("left-ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push("right-ellipsis");
  pages.push(totalPages);

  return pages;
}

export default function Collections() {
  const [searchParams, setSearchParams] = useSearchParams();
  const topRef = useRef(null);

  const urlSearch = searchParams.get("search") || "";
  const urlCategory = searchParams.get("category") || "";
  const urlMinPrice = searchParams.get("minPrice") || "";
  const urlMaxPrice = searchParams.get("maxPrice") || "";
  const urlInStock = searchParams.get("inStock") === "true";
  const rawSort = searchParams.get("sort") || "newest";
  const urlSort = VALID_SORT_VALUES.has(rawSort) ? rawSort : "newest";
  const urlPage = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [minPriceInput, setMinPriceInput] = useState(urlMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(urlMaxPrice);
  const [priceError, setPriceError] = useState(() =>
    validatePriceRange(urlMinPrice, urlMaxPrice)
  );

  const [availableCategories, setAvailableCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: urlPage,
    limit: PAGE_LIMIT,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const updateParams = useCallback(
    (updates, { resetPage = true, replace = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);

          Object.entries(updates).forEach(([key, value]) => {
            const shouldDelete =
              value === undefined ||
              value === null ||
              value === "" ||
              value === false ||
              (key === "sort" && value === "newest") ||
              (key === "page" && Number(value) <= 1);

            if (shouldDelete) {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          });

          if (resetPage) {
            next.delete("page");
          }

          return next;
        },
        { replace }
      );
    },
    [setSearchParams]
  );

  // Sync local inputs when URL changes via Back/Forward or Clear All
  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    setMinPriceInput(urlMinPrice);
    setMaxPriceInput(urlMaxPrice);
    setPriceError(validatePriceRange(urlMinPrice, urlMaxPrice));
  }, [urlMinPrice, urlMaxPrice]);

  // Debounce search input (350 ms)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;

    const timer = setTimeout(() => {
      updateParams({ search: trimmed }, { resetPage: true, replace: true });
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateParams]);

  // Debounce Min–Max price inputs (450 ms) with client-side validation
  useEffect(() => {
    const validationMessage = validatePriceRange(minPriceInput, maxPriceInput);
    setPriceError(validationMessage);
    if (validationMessage) return;

    if (minPriceInput === urlMinPrice && maxPriceInput === urlMaxPrice) return;

    const timer = setTimeout(() => {
      updateParams(
        { minPrice: minPriceInput.trim(), maxPrice: maxPriceInput.trim() },
        { resetPage: true, replace: true }
      );
    }, 450);

    return () => clearTimeout(timer);
  }, [minPriceInput, maxPriceInput, urlMinPrice, urlMaxPrice, updateParams]);

  // Close mobile filter drawer on Escape
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileFiltersOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileFiltersOpen]);

  // Load distinct categories from active catalog products (up to 50 items)
  useEffect(() => {
    const controller = new AbortController();

    getProducts({ page: 1, limit: 50 }, { signal: controller.signal })
      .then((response) => {
        const payload = response.data?.data ?? response.data ?? {};
        const list = Array.isArray(payload.products) ? payload.products : [];
        const unique = Array.from(
          new Set(list.map((item) => item.category?.trim()).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b));
        setAvailableCategories(unique);
      })
      .catch(() => {
        // Keep pill bar functional with "All" and any active URL category
      });

    return () => controller.abort();
  }, []);

  // Fetch filtered products whenever URL state changes
  useEffect(() => {
    const urlPriceError = validatePriceRange(urlMinPrice, urlMaxPrice);
    if (urlPriceError) {
      setLoading(false);
      setError("");
      setProducts([]);
      setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");

    getProducts(
      {
        search: urlSearch || undefined,
        category: urlCategory || undefined,
        minPrice: urlMinPrice || undefined,
        maxPrice: urlMaxPrice || undefined,
        inStock: urlInStock ? "true" : undefined,
        sort: urlSort,
        page: urlPage,
        limit: PAGE_LIMIT,
      },
      { signal: controller.signal }
    )
      .then((response) => {
        const payload = response.data?.data ?? response.data ?? {};
        const fetchedProducts = Array.isArray(payload.products) ? payload.products : [];
        const fetchedPagination = payload.pagination ?? {
          total: fetchedProducts.length,
          page: urlPage,
          limit: PAGE_LIMIT,
          totalPages: fetchedProducts.length > 0 ? 1 : 0,
          hasNextPage: false,
          hasPrevPage: false,
        };

        // Guard against manually landing past the last page
        if (fetchedProducts.length === 0 && fetchedPagination.total > 0 && urlPage > 1) {
          updateParams({ page: 1 }, { resetPage: false, replace: true });
          return;
        }

        setProducts(fetchedProducts);
        setPagination(fetchedPagination);
      })
      .catch((err) => {
        if (axios.isCancel(err) || err?.code === "ERR_CANCELED") return;
        setError(
          err?.response?.data?.error ||
            "Unable to load collections right now. Please try again."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    urlSearch,
    urlCategory,
    urlMinPrice,
    urlMaxPrice,
    urlInStock,
    urlSort,
    urlPage,
    retryCount,
    updateParams,
  ]);

  const categoryPills = useMemo(() => {
    const list = [...availableCategories];
    if (
      urlCategory &&
      !list.some((cat) => cat.toLowerCase() === urlCategory.toLowerCase())
    ) {
      list.unshift(urlCategory);
    }
    return list;
  }, [availableCategories, urlCategory]);

  const activeFilterCount =
    (urlCategory ? 1 : 0) +
    (urlSearch ? 1 : 0) +
    (urlMinPrice || urlMaxPrice ? 1 : 0) +
    (urlInStock ? 1 : 0);

  const sidebarFilterCount =
    (urlMinPrice || urlMaxPrice ? 1 : 0) + (urlInStock ? 1 : 0);

  const hasActiveFilters = activeFilterCount > 0 || urlSort !== "newest";

  function handleResetAll() {
    setSearchInput("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setPriceError("");
    setMobileFiltersOpen(false);
    setSearchParams({}, { replace: false });
  }

  function handleApplyPricePreset(minVal, maxVal) {
    setMinPriceInput(minVal);
    setMaxPriceInput(maxVal);
    setPriceError("");
    updateParams({ minPrice: minVal, maxPrice: maxVal }, { resetPage: true });
  }

  function handlePageChange(nextPage) {
    if (nextPage < 1 || nextPage === urlPage) return;
    if (pagination.totalPages && nextPage > pagination.totalPages) return;
    updateParams({ page: nextPage }, { resetPage: false });
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const startResult =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endResult = Math.min(pagination.total, pagination.page * pagination.limit);

  return (
    <section
      ref={topRef}
      className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12"
    >
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-amber-900">
            Alora Atelier
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#29231f]">
            Collections
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Handcrafted pieces filtered by style, budget, and availability.
          </p>
        </div>

        {!loading && !error && (
          <p className="text-sm text-stone-500">
            {pagination.total === 0
              ? "0 pieces found"
              : `Showing ${startResult}–${endResult} of ${pagination.total} ${
                  pagination.total === 1 ? "piece" : "pieces"
                }`}
          </p>
        )}
      </div>

      {/* Category Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter by category"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!urlCategory}
          onClick={() => updateParams({ category: "" }, { resetPage: true })}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
            !urlCategory
              ? "border-[#29231f] bg-[#29231f] text-white"
              : "border-stone-300 bg-white text-stone-700 hover:border-amber-800/60 hover:text-amber-900"
          }`}
        >
          All
        </button>

        {categoryPills.map((category) => {
          const isSelected = urlCategory.toLowerCase() === category.toLowerCase();
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => updateParams({ category }, { resetPage: true })}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                isSelected
                  ? "border-[#29231f] bg-[#29231f] text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:border-amber-800/60 hover:text-amber-900"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Search + Sort + Mobile Filters Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search necklaces, kundan, floral..."
            aria-label="Search jewelry"
            className="w-full rounded-full border border-stone-300 bg-white py-2.5 pl-10 pr-10 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                updateParams({ search: "" }, { resetPage: true });
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-[#29231f] lg:hidden"
          >
            <SlidersHorizontal className="size-4" />
            Filters
            {sidebarFilterCount > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-amber-800 text-[11px] font-semibold text-white">
                {sidebarFilterCount}
              </span>
            )}
          </button>

          <label className="flex flex-1 items-center gap-2 text-sm text-stone-600 sm:flex-initial">
            <span className="hidden shrink-0 sm:inline">Sort by</span>
            <select
              value={urlSort}
              onChange={(e) => updateParams({ sort: e.target.value }, { resetPage: true })}
              aria-label="Sort products"
              className="w-full rounded-full border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15 sm:w-auto"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {urlCategory && (
            <button
              type="button"
              onClick={() => updateParams({ category: "" }, { resetPage: true })}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-800/20 hover:bg-amber-100"
            >
              Category: {urlCategory}
              <X className="size-3.5" />
            </button>
          )}
          {urlSearch && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                updateParams({ search: "" }, { resetPage: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-800/20 hover:bg-amber-100"
            >
              Search: “{urlSearch}”
              <X className="size-3.5" />
            </button>
          )}
          {(urlMinPrice || urlMaxPrice) && (
            <button
              type="button"
              onClick={() => handleApplyPricePreset("", "")}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-800/20 hover:bg-amber-100"
            >
              Price:{" "}
              {urlMinPrice ? formatCurrency(urlMinPrice) : "₹0"} –{" "}
              {urlMaxPrice ? formatCurrency(urlMaxPrice) : "Any"}
              <X className="size-3.5" />
            </button>
          )}
          {urlInStock && (
            <button
              type="button"
              onClick={() => updateParams({ inStock: false }, { resetPage: true })}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-800/20 hover:bg-amber-100"
            >
              In stock only
              <X className="size-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleResetAll}
            className="px-2 text-xs font-medium text-stone-600 underline underline-offset-4 hover:text-[#29231f]"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Main Content Layout */}
      <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <FilterSidebar
            minPrice={minPriceInput}
            maxPrice={maxPriceInput}
            inStock={urlInStock}
            priceError={priceError}
            hasActiveFilters={hasActiveFilters}
            onMinPriceChange={setMinPriceInput}
            onMaxPriceChange={setMaxPriceInput}
            onApplyPricePreset={handleApplyPricePreset}
            onInStockChange={(checked) =>
              updateParams({ inStock: checked }, { resetPage: true })
            }
            onReset={handleResetAll}
          />
        </aside>

        {/* Product Grid Area */}
        <div className="space-y-8">
          {error ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-6 py-14 text-center"
            >
              <AlertCircle className="size-8 text-red-600" />
              <h2 className="mt-3 text-base font-semibold text-[#29231f]">
                Could not load products
              </h2>
              <p className="mt-1 max-w-md text-sm text-stone-600">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#29231f] px-5 py-2 text-sm font-medium text-white hover:bg-amber-900"
              >
                <RotateCcw className="size-4" /> Retry
              </button>
            </div>
          ) : loading ? (
            <div
              aria-busy="true"
              aria-label="Loading products"
              className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
            >
              {Array.from({ length: 6 }, (_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
              <Search className="size-8 text-stone-400" />
              <h2 className="mt-3 text-lg font-semibold text-[#29231f]">
                No pieces match your filters
              </h2>
              <p className="mt-1 max-w-sm text-sm text-stone-500">
                {priceError
                  ? "Adjust your minimum and maximum price range to browse available jewelry."
                  : "Try clearing one or more filters or searching with a broader term."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#29231f] px-5 py-2 text-sm font-medium text-white hover:bg-amber-900"
                >
                  <RotateCcw className="size-4" /> Clear all filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <nav
                  aria-label="Catalog pagination"
                  className="flex flex-wrap items-center justify-center gap-2 pt-2"
                >
                  <button
                    type="button"
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={!pagination.hasPrevPage}
                    className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-[#29231f] transition-colors hover:border-amber-800/60 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" /> Prev
                  </button>

                  {getPaginationItems(pagination.page, pagination.totalPages).map(
                    (entry) =>
                      typeof entry === "string" ? (
                        <span
                          key={entry}
                          className="px-1.5 text-sm text-stone-400"
                          aria-hidden="true"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={entry}
                          type="button"
                          onClick={() => handlePageChange(entry)}
                          aria-current={entry === pagination.page ? "page" : undefined}
                          className={`flex size-9 items-center justify-center rounded-full text-sm font-medium transition-colors ${
                            entry === pagination.page
                              ? "bg-[#29231f] text-white"
                              : "border border-stone-200 bg-white text-stone-700 hover:border-amber-800/60 hover:text-amber-900"
                          }`}
                        >
                          {entry}
                        </button>
                      )
                  )}

                  <button
                    type="button"
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={!pagination.hasNextPage}
                    className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-[#29231f] transition-colors hover:border-amber-800/60 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next <ChevronRight className="size-4" />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Filter collections"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative ml-auto flex h-full w-full max-w-xs flex-col overflow-y-auto bg-[#faf7f2] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-base font-semibold text-[#29231f]">
                Filter pieces
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-full p-1.5 text-stone-600 hover:bg-stone-200"
              >
                <X className="size-5" />
              </button>
            </div>

            <FilterSidebar
              minPrice={minPriceInput}
              maxPrice={maxPriceInput}
              inStock={urlInStock}
              priceError={priceError}
              hasActiveFilters={hasActiveFilters}
              onMinPriceChange={setMinPriceInput}
              onMaxPriceChange={setMaxPriceInput}
              onApplyPricePreset={handleApplyPricePreset}
              onInStockChange={(checked) =>
                updateParams({ inStock: checked }, { resetPage: true })
              }
              onReset={handleResetAll}
            />

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-5 w-full rounded-full bg-[#29231f] px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-900"
            >
              Show results
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
