import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { submitInquiry } from "../../api/inquiryApi.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { isValidEmail } from "../../utils/validators.js";

const JEWELRY_TYPES = [
  "Necklace / Choker",
  "Earrings / Jhumkas",
  "Ring",
  "Bracelet / Bangle",
  "Bridal Set",
  "Anklet / Maang Tikka",
  "Other",
];

const METAL_TYPES = [
  "22k Gold-Plated Brass",
  "Antique Gold Finish",
  "925 Sterling Silver",
  "Rose Gold Finish",
  "Oxidised Silver",
  "Not sure yet",
];

const BUDGET_RANGES = [
  "Under ₹2,000",
  "₹2,000 – ₹5,000",
  "₹5,000 – ₹10,000",
  "₹10,000 – ₹25,000",
  "Above ₹25,000",
];

const OCCASIONS = [
  "Bridal / Wedding",
  "Festive / Diwali",
  "Engagement",
  "Anniversary",
  "Birthday Gift",
  "Everyday Wear",
  "Other",
];

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const PHONE_REGEX = /^[0-9+\-\s()]{8,15}$/;

const INITIAL_FORM = {
  name: "",
  email: "",
  phone: "",
  jewelryType: "",
  metalType: "",
  budget: "",
  occasion: "",
  description: "",
};

export default function Contact() {
  const { user } = useAuth();
  const location = useLocation();
  const fileInputRef = useRef(null);

  const [mode, setMode] = useState(
    location.hash === "#general" ? "general" : "custom"
  );
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    name: user?.name || "",
    email: user?.email || "",
  }));
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedInquiry, setSubmittedInquiry] = useState(null);

  useEffect(() => {
    if (location.hash === "#general") setMode("general");
    if (location.hash === "#inquiry") setMode("custom");
  }, [location.hash]);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const handleFieldChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
    if (submitError) setSubmitError("");
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setErrors((prev) => ({
        ...prev,
        image: "Please upload a JPG, PNG, WebP, or AVIF image.",
      }));
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        image: "Reference image must be 5 MB or smaller.",
      }));
      e.target.value = "";
      return;
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setErrors((prev) => ({ ...prev, image: "" }));
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validate = () => {
    const next = {};
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const description = form.description.trim();

    if (name.length < 2 || name.length > 100) {
      next.name = "Please enter your name (2 to 100 characters).";
    }
    if (!isValidEmail(email)) {
      next.email = "Please enter a valid email address.";
    }
    if (phone && !PHONE_REGEX.test(phone)) {
      next.phone = "Enter a valid phone number (8 to 15 digits/symbols).";
    }
    if (description.length < 10) {
      next.description = "Please describe your request in at least 10 characters.";
    } else if (description.length > 2000) {
      next.description = "Description must be 2,000 characters or fewer.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload =
        mode === "custom"
          ? form
          : {
              name: form.name,
              email: form.email,
              phone: form.phone,
              jewelryType: "General Question",
              description: form.description,
            };

      const res = await submitInquiry(payload, mode === "custom" ? imageFile : null);
      const saved = res?.data?.data?.inquiry || res?.data?.inquiry || res?.data || {};
      setSubmittedInquiry({
        id: saved.id || null,
        name: form.name.trim(),
        email: form.email.trim(),
        mode,
      });
      setForm({
        ...INITIAL_FORM,
        name: user?.name || "",
        email: user?.email || "",
      });
      clearImage();
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        "Could not submit your inquiry right now. Please try again.";
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-ivory text-espresso">
      {/* Header */}
      <section className="border-b border-champagne bg-espresso px-6 py-16 text-ivory">
        <div className="mx-auto max-w-5xl">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            <Sparkles className="h-3.5 w-3.5" />
            Get in Touch
          </p>
          <h1 className="mt-3 font-serif text-5xl font-semibold leading-tight sm:text-6xl">
            Contact &amp; Custom Jewelry Studio
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ivory/80">
            Have a question about an order, sizing, or delivery? Or want a bespoke piece crafted
            for a wedding or gift? Send us a note below.
          </p>
        </div>
      </section>

      <section id="inquiry" className="mx-auto grid max-w-6xl gap-10 px-6 py-14 lg:grid-cols-3">
        {/* Form Area */}
        <div className="lg:col-span-2">
          <div className="rounded-3xl border border-champagne bg-white p-6 shadow-xs sm:p-9">
            {/* Mode Switch */}
            <div className="flex flex-wrap gap-2 rounded-2xl bg-cream p-1.5">
              <button
                type="button"
                onClick={() => {
                  setMode("custom");
                  setSubmittedInquiry(null);
                  setSubmitError("");
                }}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                  mode === "custom"
                    ? "bg-espresso text-ivory shadow-xs"
                    : "text-espresso/75 hover:text-espresso"
                }`}
              >
                <Sparkles className="h-4 w-4" />
                Custom Jewelry Request
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("general");
                  setSubmittedInquiry(null);
                  setSubmitError("");
                }}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                  mode === "general"
                    ? "bg-espresso text-ivory shadow-xs"
                    : "text-espresso/75 hover:text-espresso"
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                General Question
              </button>
            </div>

            {submittedInquiry ? (
              <div className="mt-8 rounded-2xl border border-gold/40 bg-ivory p-7 text-center">
                <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-cream text-gold-dark">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-serif text-3xl font-semibold text-espresso">
                  Thank you, {submittedInquiry.name}.
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-taupe">
                  Your {submittedInquiry.mode === "custom" ? "custom jewelry request" : "message"}{" "}
                  has been saved. Our team typically replies to{" "}
                  <span className="font-medium text-espresso">{submittedInquiry.email}</span>{" "}
                  within 1–2 business days.
                </p>
                {submittedInquiry.id && (
                  <p className="mt-4 inline-block rounded-full border border-champagne bg-white px-4 py-1.5 text-xs font-medium text-taupe">
                    Reference ID: <span className="text-espresso">{submittedInquiry.id}</span>
                  </p>
                )}
                <div className="mt-7 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSubmittedInquiry(null)}
                    className="cursor-pointer rounded-full border border-espresso/25 px-6 py-2.5 text-sm font-medium text-espresso transition hover:border-espresso"
                  >
                    Send another message
                  </button>
                  <Link
                    to="/collections"
                    className="inline-flex items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-medium text-ivory transition hover:bg-espresso/90"
                  >
                    Browse Collections
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="inq-name"
                      className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                    >
                      Full Name *
                    </label>
                    <input
                      id="inq-name"
                      type="text"
                      value={form.name}
                      onChange={handleFieldChange("name")}
                      placeholder="e.g., Ananya Rao"
                      className={`mt-2 w-full rounded-xl border px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                        errors.name ? "border-red-400 bg-red-50/40" : "border-champagne bg-ivory/60"
                      }`}
                    />
                    {errors.name && <p className="mt-1.5 text-xs text-red-700">{errors.name}</p>}
                  </div>

                  <div>
                    <label
                      htmlFor="inq-email"
                      className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                    >
                      Email Address *
                    </label>
                    <input
                      id="inq-email"
                      type="email"
                      value={form.email}
                      onChange={handleFieldChange("email")}
                      placeholder="you@example.com"
                      className={`mt-2 w-full rounded-xl border px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                        errors.email ? "border-red-400 bg-red-50/40" : "border-champagne bg-ivory/60"
                      }`}
                    />
                    {errors.email && <p className="mt-1.5 text-xs text-red-700">{errors.email}</p>}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inq-phone"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                  >
                    Phone / WhatsApp <span className="font-normal normal-case">(optional)</span>
                  </label>
                  <input
                    id="inq-phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleFieldChange("phone")}
                    placeholder="e.g., +91 98765 43210"
                    className={`mt-2 w-full rounded-xl border px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                      errors.phone ? "border-red-400 bg-red-50/40" : "border-champagne bg-ivory/60"
                    }`}
                  />
                  {errors.phone && <p className="mt-1.5 text-xs text-red-700">{errors.phone}</p>}
                </div>

                {mode === "custom" && (
                  <>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="inq-jewelryType"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                        >
                          Jewelry Type
                        </label>
                        <select
                          id="inq-jewelryType"
                          value={form.jewelryType}
                          onChange={handleFieldChange("jewelryType")}
                          className="mt-2 w-full rounded-xl border border-champagne bg-ivory/60 px-4 py-3 text-sm text-espresso focus:border-gold-dark focus:outline-none"
                        >
                          <option value="">Select type</option>
                          {JEWELRY_TYPES.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="inq-metalType"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                        >
                          Preferred Metal / Finish
                        </label>
                        <select
                          id="inq-metalType"
                          value={form.metalType}
                          onChange={handleFieldChange("metalType")}
                          className="mt-2 w-full rounded-xl border border-champagne bg-ivory/60 px-4 py-3 text-sm text-espresso focus:border-gold-dark focus:outline-none"
                        >
                          <option value="">Select finish</option>
                          {METAL_TYPES.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="inq-budget"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                        >
                          Estimated Budget (INR)
                        </label>
                        <select
                          id="inq-budget"
                          value={form.budget}
                          onChange={handleFieldChange("budget")}
                          className="mt-2 w-full rounded-xl border border-champagne bg-ivory/60 px-4 py-3 text-sm text-espresso focus:border-gold-dark focus:outline-none"
                        >
                          <option value="">Select budget range</option>
                          {BUDGET_RANGES.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="inq-occasion"
                          className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                        >
                          Occasion
                        </label>
                        <select
                          id="inq-occasion"
                          value={form.occasion}
                          onChange={handleFieldChange("occasion")}
                          className="mt-2 w-full rounded-xl border border-champagne bg-ivory/60 px-4 py-3 text-sm text-espresso focus:border-gold-dark focus:outline-none"
                        >
                          <option value="">Select occasion</option>
                          {OCCASIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Reference Image Upload */}
                    <div>
                      <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                        Reference Image <span className="font-normal normal-case">(optional, max 5 MB)</span>
                      </span>

                      {imagePreview ? (
                        <div className="mt-2 flex items-center gap-4 rounded-xl border border-champagne bg-ivory/60 p-3">
                          <img
                            src={imagePreview}
                            alt="Reference preview"
                            className="h-16 w-16 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-espresso">
                              {imageFile?.name}
                            </p>
                            <p className="text-xs text-taupe">
                              {((imageFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={clearImage}
                            aria-label="Remove reference image"
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-champagne bg-white text-taupe transition hover:border-red-300 hover:text-red-700"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label
                          htmlFor="inq-image"
                          className="mt-2 flex cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed border-gold/60 bg-ivory/50 px-4 py-5 text-sm text-taupe transition hover:border-gold-dark hover:bg-cream/60"
                        >
                          <Upload className="h-4 w-4 text-gold-dark" />
                          <span>Upload a sketch or inspiration photo (JPG, PNG, WebP, AVIF)</span>
                          <input
                            ref={fileInputRef}
                            id="inq-image"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            onChange={handleFileChange}
                            className="sr-only"
                          />
                        </label>
                      )}
                      {errors.image && (
                        <p className="mt-1.5 text-xs text-red-700">{errors.image}</p>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="inq-description"
                      className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                    >
                      {mode === "custom" ? "Design Details *" : "Your Message *"}
                    </label>
                    <span className="text-xs text-taupe/75">
                      {form.description.length}/2000
                    </span>
                  </div>
                  <textarea
                    id="inq-description"
                    rows={5}
                    maxLength={2000}
                    value={form.description}
                    onChange={handleFieldChange("description")}
                    placeholder={
                      mode === "custom"
                        ? "Tell us about stone colours, length, weight preference, outfit pairing, or target date..."
                        : "Share your order number or question and our team will reply promptly..."
                    }
                    className={`mt-2 w-full rounded-xl border px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                      errors.description
                        ? "border-red-400 bg-red-50/40"
                        : "border-champagne bg-ivory/60"
                    }`}
                  />
                  {errors.description && (
                    <p className="mt-1.5 text-xs text-red-700">{errors.description}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-espresso px-7 py-3.5 text-sm font-semibold tracking-wide text-ivory transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      {mode === "custom" ? "Submit Custom Request" : "Send Message"}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Studio Info Sidebar */}
        <aside className="space-y-5">
          <div className="rounded-3xl border border-champagne bg-cream/70 p-6">
            <h2 className="font-serif text-2xl font-semibold text-espresso">Studio Details</h2>
            <p className="mt-2 text-xs leading-relaxed text-taupe">
              Replace the bracketed contact placeholders below with your live store details before
              public launch.
            </p>

            <ul className="mt-5 space-y-4 text-sm text-espresso/85">
              <li className="flex gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-taupe">
                    Email
                  </p>
                  <p>[support@your-alora-domain.com]</p>
                </div>
              </li>
              <li className="flex gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-taupe">
                    Phone / WhatsApp
                  </p>
                  <p>[+91 XXXXX XXXXX]</p>
                </div>
              </li>
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-taupe">
                    Studio Location
                  </p>
                  <p>[City, State, India]</p>
                </div>
              </li>
              <li className="flex gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-taupe">
                    Response Time
                  </p>
                  <p>Typically 1–2 business days (Mon–Sat)</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-champagne bg-white p-6">
            <h3 className="font-serif text-2xl font-semibold text-espresso">
              Custom Order Timeline
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-taupe">
              Bespoke pieces generally require design confirmation, crafting time, and dispatch
              scheduling agreed over email before payment.
            </p>
            <Link
              to="/terms"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-gold-dark transition hover:text-espresso"
            >
              Read Terms &amp; Custom Policy
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </section>
    </div>
  );
}