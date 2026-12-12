import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Gem, Maximize2, X } from "lucide-react";

function normalizeImages(images) {
  const seen = new Set();
  const list = [];

  for (const entry of images || []) {
    const url = typeof entry === "string" ? entry.trim() : String(entry?.url || entry?.imageUrl || "").trim();
    if (url && !seen.has(url)) {
      seen.add(url);
      list.push(url);
    }
  }

  return list;
}

export default function ImageGallery({ images = [], name = "Product" }) {
  const gallery = useMemo(() => normalizeImages(images), [images]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
  }, [gallery.join("|")]);

  const safeIndex = gallery.length > 0 ? Math.min(activeIndex, gallery.length - 1) : 0;
  const activeUrl = gallery[safeIndex] || "";
  const isActiveBroken = !activeUrl || Boolean(brokenUrls[activeUrl]);
  const hasMultiple = gallery.length > 1;

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % gallery.length);
  };

  useEffect(() => {
    if (!lightboxOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (hasMultiple && event.key === "ArrowLeft") goPrev();
      if (hasMultiple && event.key === "ArrowRight") goNext();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen, hasMultiple, gallery.length]);

  const markBroken = (url) => {
    setBrokenUrls((prev) => ({ ...prev, [url]: true }));
  };

  if (gallery.length === 0) {
    return (
      <div
        className="flex aspect-square w-full flex-col items-center justify-center rounded-3xl border border-champagne bg-gradient-to-br from-cream to-champagne text-gold-dark"
        aria-label="No product images available"
      >
        <Gem className="h-12 w-12" />
        <span className="mt-3 text-xs font-medium uppercase tracking-[0.16em] text-taupe">
          Image coming soon
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Main Display Frame */}
      <div className="group relative overflow-hidden rounded-3xl border border-champagne bg-cream shadow-xs">
        <div className="aspect-square w-full overflow-hidden">
          {!isActiveBroken ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="block h-full w-full cursor-zoom-in focus:outline-none"
              aria-label={`Zoom image of ${name}`}
            >
              <img
                src={activeUrl}
                alt={`${name} view ${safeIndex + 1}`}
                onError={() => markBroken(activeUrl)}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            </button>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-cream to-champagne text-gold-dark">
              <Gem className="h-12 w-12" />
              <span className="mt-3 text-xs uppercase tracking-[0.16em] text-taupe">
                Preview unavailable
              </span>
            </div>
          )}
        </div>

        {!isActiveBroken && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open full-size image"
            className="absolute bottom-4 right-4 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-champagne bg-ivory/92 text-espresso shadow-sm transition hover:bg-espresso hover:text-ivory"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        )}

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-champagne bg-ivory/90 text-espresso shadow-sm transition hover:bg-espresso hover:text-ivory"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-champagne bg-ivory/90 text-espresso shadow-sm transition hover:bg-espresso hover:text-ivory"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute left-4 top-4 rounded-full bg-espresso/75 px-3 py-1 text-[11px] font-medium tracking-wider text-ivory">
              {safeIndex + 1} / {gallery.length}
            </span>
          </>
        )}
      </div>

      {/* Thumbnail Switcher (renders when multiple images exist) */}
      {hasMultiple && (
        <div
          className="grid grid-cols-4 gap-3 sm:grid-cols-5"
          role="tablist"
          aria-label="Product image thumbnails"
        >
          {gallery.map((url, index) => {
            const isActive = index === safeIndex;
            const broken = Boolean(brokenUrls[url]);

            return (
              <button
                key={url}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`View image ${index + 1}`}
                onClick={() => setActiveIndex(index)}
                className={`relative aspect-square cursor-pointer overflow-hidden rounded-xl border bg-cream transition ${
                  isActive
                    ? "border-gold-dark ring-2 ring-gold/60"
                    : "border-champagne opacity-75 hover:opacity-100"
                }`}
              >
                {!broken ? (
                  <img
                    src={url}
                    alt={`${name} thumbnail ${index + 1}`}
                    onError={() => markBroken(url)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-gold-dark">
                    <Gem className="h-5 w-5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxOpen && !isActiveBroken && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/90 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`${name} enlarged image`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="absolute right-5 top-5 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-ivory/30 bg-espresso/70 text-ivory transition hover:border-gold hover:text-gold"
          >
            <X className="h-5 w-5" />
          </button>

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  goPrev();
                }}
                aria-label="Previous image"
                className="absolute left-4 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-ivory/30 bg-espresso/70 text-ivory transition hover:border-gold hover:text-gold"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  goNext();
                }}
                aria-label="Next image"
                className="absolute right-4 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-ivory/30 bg-espresso/70 text-ivory transition hover:border-gold hover:text-gold"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <img
            src={activeUrl}
            alt={`${name} enlarged view ${safeIndex + 1}`}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[86vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}