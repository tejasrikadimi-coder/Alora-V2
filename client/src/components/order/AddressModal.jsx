import { useEffect, useState } from "react";
import { AlertCircle, Loader2, MapPin, X } from "lucide-react";

const ADDRESS_LABELS = ["Home", "Work", "Other"];

const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

function normalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

const EMPTY_FORM = {
  label: "Home",
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false,
};

const FIELD_LIMITS = {
  fullName: 100,
  addressLine1: 200,
  addressLine2: 200,
  landmark: 120,
  city: 80,
  state: 80,
};

export default function AddressModal({
  open,
  onClose,
  onSave,
  initialAddress = null,
  saving = false,
  title,
  submitLabel,
  defaultName = "",
  defaultPhone = "",
  isFirstAddress = false,
  isOnlyDefault = false,
  children,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitError("");

    if (initialAddress) {
      setForm({
        label: initialAddress.label || "Home",
        fullName: initialAddress.fullName || "",
        phone: initialAddress.phone || "",
        addressLine1: initialAddress.addressLine1 || "",
        addressLine2: initialAddress.addressLine2 || "",
        landmark: initialAddress.landmark || "",
        city: initialAddress.city || "",
        state: initialAddress.state || "",
        postalCode: initialAddress.postalCode || "",
        country: initialAddress.country || "India",
        isDefault: Boolean(initialAddress.isDefault),
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        fullName: defaultName || "",
        phone: defaultPhone || "",
        isDefault: isFirstAddress,
      });
    }
  }, [open, initialAddress, defaultName, defaultPhone, isFirstAddress]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose?.();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, saving, onClose]);

  if (!open) return null;

  // Backwards-compatible wrapper if a caller passes custom children
  if (!onSave && children) {
    return (
      <div
        className="fixed inset-0 z-50 grid place-items-center bg-espresso/60 p-4 backdrop-blur-xs"
        role="presentation"
        onClick={onClose}
      >
        <section
          className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-champagne bg-white p-6 shadow-2xl"
          role="dialog"
          aria-modal="true"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute right-4 top-4 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-champagne text-taupe transition hover:border-espresso hover:text-espresso"
          >
            <X className="h-4 w-4" />
          </button>
          {children}
        </section>
      </div>
    );
  }

  const handleChange = (field) => (event) => {
    const value =
      event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
    if (submitError) setSubmitError("");
  };

  const validate = () => {
    const next = {};
    const normalizedPhone = normalizePhone(form.phone);
    const cleanedPin = form.postalCode.replace(/\D/g, "");

    const fullNameLength = form.fullName.trim().length;
    const addressLine1Length = form.addressLine1.trim().length;
    const addressLine2Length = form.addressLine2.trim().length;
    const landmarkLength = form.landmark.trim().length;
    const cityLength = form.city.trim().length;
    const stateLength = form.state.trim().length;

    if (fullNameLength < 2 || fullNameLength > FIELD_LIMITS.fullName) {
      next.fullName = "Please enter the recipient's full name.";
    }
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      next.phone = "Enter a valid 10-digit Indian mobile number.";
    }
    if (
      addressLine1Length < 4 ||
      addressLine1Length > FIELD_LIMITS.addressLine1
    ) {
      next.addressLine1 = "Please enter house/flat number, building, or street.";
    }
    if (addressLine2Length > FIELD_LIMITS.addressLine2) {
      next.addressLine2 = "Address line 2 is too long.";
    }
    if (landmarkLength > FIELD_LIMITS.landmark) {
      next.landmark = "Landmark is too long.";
    }
    if (cityLength < 2 || cityLength > FIELD_LIMITS.city) {
      next.city = "Please enter a valid city or town.";
    }
    if (stateLength < 2 || stateLength > FIELD_LIMITS.state) {
      next.state = "Please select a state or union territory.";
    }
    if (!/^[1-9]\d{5}$/.test(cleanedPin)) {
      next.postalCode = "Enter a valid 6-digit PIN code.";
    }

    setErrors(next);
    return { valid: Object.keys(next).length === 0, normalizedPhone, cleanedPin };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");
    const { valid, normalizedPhone, cleanedPin } = validate();
    if (!valid) return;

    const payload = {
      label: form.label,
      fullName: form.fullName.trim(),
      phone: normalizedPhone,
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim() || null,
      landmark: form.landmark.trim() || null,
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: cleanedPin,
      country: "India",
      isDefault: isFirstAddress || isOnlyDefault ? true : Boolean(form.isDefault),
    };

    try {
      await onSave?.(payload);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Could not save this address. Please try again.";
      setSubmitError(msg);
    }
  };

  const modalTitle =
    title || (initialAddress ? "Edit Shipping Address" : "Add Shipping Address");
  const primaryLabel =
    submitLabel || (initialAddress ? "Save Changes" : "Save Address");
  const defaultLocked = isFirstAddress || isOnlyDefault;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/65 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={() => {
        if (!saving) onClose?.();
      }}
    >
      <section
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-champagne bg-ivory shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="address-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-champagne bg-espresso px-6 py-5 text-ivory">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gold/20 text-gold">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <h2 id="address-modal-title" className="font-serif text-2xl font-semibold">
                {modalTitle}
              </h2>
              <p className="text-xs text-ivory/70">Indian shipping delivery details</p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close address form"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-ivory/25 text-ivory/80 transition hover:border-gold hover:text-gold disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto px-6 py-6">
          {submitError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Label Chips */}
          <div className="mb-5">
            <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
              Save As
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {ADDRESS_LABELS.map((label) => {
                const selected = form.label === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, label }))}
                    className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold tracking-wide transition ${
                      selected
                        ? "border-espresso bg-espresso text-ivory"
                        : "border-champagne bg-white text-espresso hover:border-gold-dark"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Full Name */}
            <div>
              <label
                htmlFor="addr-fullName"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Full Name *
              </label>
              <input
                id="addr-fullName"
                type="text"
                maxLength={FIELD_LIMITS.fullName}
                value={form.fullName}
                onChange={handleChange("fullName")}
                placeholder="e.g., Priya Sharma"
                className={`mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                  errors.fullName ? "border-red-400 bg-red-50/40" : "border-champagne bg-white"
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-700">{errors.fullName}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label
                htmlFor="addr-phone"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Mobile Number *
              </label>
              <div
                className={`mt-1.5 flex overflow-hidden rounded-xl border bg-white focus-within:border-gold-dark ${
                  errors.phone ? "border-red-400 bg-red-50/40" : "border-champagne"
                }`}
              >
                <span className="flex items-center border-r border-champagne bg-cream/70 px-3 text-xs font-semibold text-taupe">
                  +91
                </span>
                <input
                  id="addr-phone"
                  type="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={handleChange("phone")}
                  placeholder="9876543210"
                  className="w-full bg-transparent px-3 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:outline-none"
                />
              </div>
              {errors.phone && (
                <p className="mt-1 text-xs text-red-700">{errors.phone}</p>
              )}
            </div>

            {/* Address Line 1 */}
            <div className="sm:col-span-2">
              <label
                htmlFor="addr-line1"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Flat, House No., Building, Street *
              </label>
              <input
                id="addr-line1"
                type="text"
                maxLength={FIELD_LIMITS.addressLine1}
                value={form.addressLine1}
                onChange={handleChange("addressLine1")}
                placeholder="e.g., Flat 302, Lotus Residency, Jubilee Hills"
                className={`mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                  errors.addressLine1 ? "border-red-400 bg-red-50/40" : "border-champagne bg-white"
                }`}
              />
              {errors.addressLine1 && (
                <p className="mt-1 text-xs text-red-700">{errors.addressLine1}</p>
              )}
            </div>

            {/* Address Line 2 */}
            <div>
              <label
                htmlFor="addr-line2"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Area / Colony <span className="font-normal normal-case">(optional)</span>
              </label>
              <input
                id="addr-line2"
                type="text"
                maxLength={FIELD_LIMITS.addressLine2}
                value={form.addressLine2}
                onChange={handleChange("addressLine2")}
                placeholder="e.g., Road No. 36"
                className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
              />
              {errors.addressLine2 && (
                <p className="mt-1 text-xs text-red-700">{errors.addressLine2}</p>
              )}
            </div>

            {/* Landmark */}
            <div>
              <label
                htmlFor="addr-landmark"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Landmark <span className="font-normal normal-case">(optional)</span>
              </label>
              <input
                id="addr-landmark"
                type="text"
                maxLength={FIELD_LIMITS.landmark}
                value={form.landmark}
                onChange={handleChange("landmark")}
                placeholder="e.g., Near Metro Station"
                className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
              />
              {errors.landmark && (
                <p className="mt-1 text-xs text-red-700">{errors.landmark}</p>
              )}
            </div>

            {/* City */}
            <div>
              <label
                htmlFor="addr-city"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                City / Town *
              </label>
              <input
                id="addr-city"
                type="text"
                maxLength={FIELD_LIMITS.city}
                value={form.city}
                onChange={handleChange("city")}
                placeholder="e.g., Hyderabad"
                className={`mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                  errors.city ? "border-red-400 bg-red-50/40" : "border-champagne bg-white"
                }`}
              />
              {errors.city && (
                <p className="mt-1 text-xs text-red-700">{errors.city}</p>
              )}
            </div>

            {/* State */}
            <div>
              <label
                htmlFor="addr-state"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                State / UT *
              </label>
              <select
                id="addr-state"
                value={form.state}
                onChange={handleChange("state")}
                className={`mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm text-espresso focus:border-gold-dark focus:outline-none ${
                  errors.state ? "border-red-400 bg-red-50/40" : "border-champagne bg-white"
                }`}
              >
                <option value="">Select state</option>
                {INDIAN_STATES_AND_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
              {errors.state && (
                <p className="mt-1 text-xs text-red-700">{errors.state}</p>
              )}
            </div>

            {/* PIN Code */}
            <div>
              <label
                htmlFor="addr-pin"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                PIN Code *
              </label>
              <input
                id="addr-pin"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={form.postalCode}
                onChange={(event) => {
                  const digitsOnly = event.target.value.replace(/\D/g, "").slice(0, 6);
                  setForm((prev) => ({ ...prev, postalCode: digitsOnly }));
                  if (errors.postalCode) setErrors((prev) => ({ ...prev, postalCode: "" }));
                }}
                placeholder="e.g., 500033"
                className={`mt-1.5 w-full rounded-xl border px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                  errors.postalCode ? "border-red-400 bg-red-50/40" : "border-champagne bg-white"
                }`}
              />
              {errors.postalCode && (
                <p className="mt-1 text-xs text-red-700">{errors.postalCode}</p>
              )}
            </div>

            {/* Country (fixed India) */}
            <div>
              <label
                htmlFor="addr-country"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Country
              </label>
              <input
                id="addr-country"
                type="text"
                value="India"
                disabled
                className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-champagne bg-cream/60 px-4 py-2.5 text-sm text-taupe"
              />
            </div>
          </div>

          {/* Default Toggle */}
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-champagne bg-white px-4 py-3 text-sm">
            <input
              type="checkbox"
              checked={defaultLocked ? true : form.isDefault}
              disabled={defaultLocked}
              onChange={handleChange("isDefault")}
              className="mt-0.5 h-4 w-4 accent-[#221c18]"
            />
            <span>
              <span className="font-medium text-espresso">
                Set as default shipping address
              </span>
              <span className="block text-xs text-taupe">
                {defaultLocked
                  ? "Your only saved address stays default automatically."
                  : "Pre-selected first during future checkouts."}
              </span>
            </span>
          </label>

          {/* Footer Buttons */}
          <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-champagne pt-5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="cursor-pointer rounded-full border border-champagne bg-white px-6 py-2.5 text-sm font-medium text-espresso transition hover:border-espresso disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-7 py-2.5 text-sm font-semibold text-ivory transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                primaryLabel
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}