import { RotateCcw } from "lucide-react";

const PRICE_PRESETS = [
  { label: "Under ₹1,000", min: "", max: "1000" },
  { label: "₹1,000 – ₹2,500", min: "1000", max: "2500" },
  { label: "₹2,500 – ₹5,000", min: "2500", max: "5000" },
  { label: "Above ₹5,000", min: "5000", max: "" },
];

export default function FilterSidebar({
  minPrice = "",
  maxPrice = "",
  inStock = false,
  priceError = "",
  hasActiveFilters = false,
  onMinPriceChange = () => {},
  onMaxPriceChange = () => {},
  onApplyPricePreset = () => {},
  onInStockChange = () => {},
  onReset = () => {},
}) {
  return (
    <div className="space-y-6 rounded-2xl border border-stone-200/80 bg-white p-5">
      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#29231f]">
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-900 transition-colors hover:text-amber-700"
          >
            <RotateCcw className="size-3.5" /> Reset all
          </button>
        )}
      </div>

      {/* Min–Max Price Range */}
      <div className="space-y-3">
        <p className="text-sm font-medium text-[#29231f]">Price range (INR)</p>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="grid gap-1 text-xs text-stone-600">
            Min
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">
                ₹
              </span>
              <input
                type="number"
                min="0"
                step="50"
                inputMode="numeric"
                placeholder="0"
                value={minPrice}
                onChange={(e) => onMinPriceChange(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-6 pr-2.5 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
              />
            </div>
          </label>

          <label className="grid gap-1 text-xs text-stone-600">
            Max
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">
                ₹
              </span>
              <input
                type="number"
                min="0"
                step="50"
                inputMode="numeric"
                placeholder="Any"
                value={maxPrice}
                onChange={(e) => onMaxPriceChange(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-6 pr-2.5 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
              />
            </div>
          </label>
        </div>

        {priceError && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {priceError}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5 pt-1">
          {PRICE_PRESETS.map((preset) => {
            const isActive =
              String(minPrice) === preset.min && String(maxPrice) === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onApplyPricePreset(preset.min, preset.max)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? "border-[#29231f] bg-[#29231f] text-white"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-800/50 hover:text-amber-900"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability */}
      <div className="border-t border-stone-100 pt-4">
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => onInStockChange(e.target.checked)}
            className="mt-0.5 size-4 rounded border-stone-300 accent-amber-900"
          />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium text-[#29231f]">In stock only</span>
            <span className="text-xs text-stone-500">Hide sold-out pieces</span>
          </span>
        </label>
      </div>
    </div>
  );
}