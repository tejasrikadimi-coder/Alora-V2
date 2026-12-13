import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  createOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from "../../api/orderApi.js";
import * as userApi from "../../api/userApi.js";
import Loader from "../../components/common/Loader.jsx";
import AddressModal from "../../components/order/AddressModal.jsx";
import CheckoutSummary from "../../components/order/CheckoutSummary.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCart } from "../../context/CartContext.jsx";
import { formatCurrency } from "../../utils/currency.js";

function loadRazorpaySdk() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required."));
  }
  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Could not load Razorpay SDK.")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () =>
      reject(new Error("Failed to load Razorpay Checkout. Check your internet connection."));
    document.head.appendChild(script);
  });
}

function extractApiError(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  );
}

function buildShippingPayload(address, notes) {
  return {
    shippingName: address.fullName,
    shippingPhone: address.phone,
    shippingLine1: address.addressLine1,
    shippingLine2: address.addressLine2 || "",
    shippingCity: address.city,
    shippingState: address.state,
    shippingPincode: String(address.postalCode || "").replace(/\D/g, ""),
    notes: notes.trim(),
  };
}

export default function Checkout() {
  const { user } = useAuth();
  const {
    items,
    subtotal,
    shippingFee,
    totalAmount,
    isLoading: cartLoading,
    refreshCart,
  } = useCart();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState("RAZORPAY");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [formError, setFormError] = useState("");

  // Post-checkout screens: "form" | "success" | "failure"
  const [view, setView] = useState("form");
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [failureState, setFailureState] = useState(null);
  const [pendingOrderId, setPendingOrderId] = useState(null);

  const fetchAddresses = useCallback(async () => {
    setAddressesLoading(true);
    try {
      const response = await userApi.getAddresses?.();
      const payload = response?.data?.data ?? response?.data ?? {};
      const list = Array.isArray(payload.addresses)
        ? payload.addresses
        : Array.isArray(payload)
          ? payload
          : [];

      setAddresses(list);
      if (list.length > 0) {
        const preferred = list.find((addr) => addr.isDefault) || list[0];
        setSelectedAddressId((prev) =>
          prev && list.some((a) => a.id === prev) ? prev : preferred.id
        );
      }
    } catch {
      setAddresses([]);
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  const selectedAddress =
    addresses.find((addr) => addr.id === selectedAddressId) || null;

  async function handleSaveAddress(payload) {
    setSavingAddress(true);
    try {
      const response = await userApi.createAddress?.(payload);
      const created =
        response?.data?.data?.address ?? response?.data?.address ?? null;
      await fetchAddresses();
      if (created?.id) {
        setSelectedAddressId(created.id);
      }
      setAddressModalOpen(false);
      setFormError("");
    } finally {
      setSavingAddress(false);
    }
  }

  async function launchRazorpayPopup(rpData, address) {
    await loadRazorpaySdk();

    const options = {
      key: rpData.keyId,
      amount: rpData.amount,
      currency: rpData.currency || "INR",
      name: "Alora Handmade Jewelry",
      description: `Order ${rpData.orderNumber || ""}`.trim(),
      order_id: rpData.razorpayOrderId,
      prefill: {
        name: address?.fullName || user?.name || "",
        email: user?.email || "",
        contact: address?.phone ? `+91${address.phone}` : "",
      },
      theme: {
        color: "#221c18",
      },
      modal: {
        ondismiss: () => {
          setSubmitting(false);
          setFailureState({
            orderNumber: rpData.orderNumber,
            orderId: rpData.orderId,
            reason: "Payment popup was closed before completing the transaction.",
          });
          setView("failure");
        },
      },
      handler: async (response) => {
        setVerifying(true);
        try {
          const verifyRes = await verifyRazorpayPayment({
            orderId: rpData.orderId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          const verifiedOrder = verifyRes.data?.data?.order;
          setConfirmedOrder(verifiedOrder);
          setPendingOrderId(null);
          setView("success");
          await refreshCart();
        } catch (verifyErr) {
          setFailureState({
            orderNumber: rpData.orderNumber,
            orderId: rpData.orderId,
            reason: extractApiError(
              verifyErr,
              "Payment verification failed. If money was deducted, please contact support with your order number."
            ),
          });
          setView("failure");
        } finally {
          setVerifying(false);
          setSubmitting(false);
        }
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", (failedResp) => {
      setSubmitting(false);
      setFailureState({
        orderNumber: rpData.orderNumber,
        orderId: rpData.orderId,
        reason:
          failedResp?.error?.description ||
          "Your payment could not be processed. Please try again.",
      });
      setView("failure");
    });

    rzp.open();
  }

  async function handlePlaceOrder() {
    setFormError("");

    if (!selectedAddress) {
      setFormError("Please select or add a delivery address to continue.");
      return;
    }

    const shippingPayload = buildShippingPayload(selectedAddress, notes);
    setSubmitting(true);

    try {
      if (paymentMethod === "COD") {
        const response = await createOrder({
          ...shippingPayload,
          paymentMethod: "COD",
        });
        const order = response.data?.data?.order;
        setConfirmedOrder(order);
        setView("success");
        await refreshCart();
        setSubmitting(false);
        return;
      }

      // Razorpay Online Flow
      const rpResponse = await createRazorpayOrder(shippingPayload);
      const rpData = rpResponse.data?.data;
      setPendingOrderId(rpData?.orderId || null);
      await launchRazorpayPopup(rpData, selectedAddress);
    } catch (err) {
      setSubmitting(false);
      setFormError(
        extractApiError(err, "Unable to initiate your order. Please try again.")
      );
    }
  }

  async function handleRetryRazorpay() {
    const orderIdToRetry = failureState?.orderId || pendingOrderId;
    if (!orderIdToRetry) {
      setView("form");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const rpResponse = await createRazorpayOrder({ orderId: orderIdToRetry });
      const rpData = rpResponse.data?.data;
      setView("form");
      await launchRazorpayPopup(rpData, selectedAddress);
    } catch (err) {
      setSubmitting(false);
      setFailureState((prev) => ({
        ...prev,
        reason: extractApiError(err, "Could not restart payment. Please try again."),
      }));
    }
  }

  // ---- Screen 1: Order Confirmation ----
  if (view === "success" && confirmedOrder) {
    const isPaid = confirmedOrder.payment?.status === "PAID";

    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-3xl border border-champagne bg-white p-7 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="size-9" />
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            Order Confirmed
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-espresso sm:text-4xl">
            Thank you for your order!
          </h1>
          <p className="mt-2 text-sm text-taupe">
            Order number{" "}
            <strong className="font-semibold text-espresso">
              {confirmedOrder.orderNumber}
            </strong>{" "}
            has been {isPaid ? "confirmed and paid" : "placed for Cash on Delivery"}.
          </p>

          <div className="mt-6 grid gap-3 rounded-2xl border border-champagne/80 bg-cream/40 p-5 text-left text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-taupe">
                Payment Status
              </p>
              <p className="mt-1 font-semibold text-espresso">
                {isPaid ? "Paid Online (Razorpay)" : "Cash on Delivery"}
              </p>
              <p className="text-xs text-taupe">
                Total: {formatCurrency(confirmedOrder.totalAmount)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-taupe">
                Delivering To
              </p>
              <p className="mt-1 font-medium text-espresso">
                {confirmedOrder.shippingName}
              </p>
              <p className="text-xs text-taupe">
                {confirmedOrder.shippingCity}, {confirmedOrder.shippingState} –{" "}
                {confirmedOrder.shippingPincode}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/orders"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-espresso px-7 py-3 text-sm font-medium text-ivory transition hover:bg-espresso/90"
            >
              Track my orders <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/collections"
              className="inline-flex items-center justify-center rounded-full border border-champagne bg-white px-7 py-3 text-sm font-medium text-espresso transition hover:border-espresso"
            >
              Continue shopping
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // ---- Screen 2: Payment Failure / Dismissed ----
  if (view === "failure") {
    return (
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-3xl border border-red-200 bg-white p-7 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-50 text-red-600">
            <XCircle className="size-9" />
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-red-600">
            Payment Incomplete
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-espresso">
            Your payment wasn&apos;t completed
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-taupe">
            {failureState?.reason || "Something went wrong while completing payment."}
          </p>
          {failureState?.orderNumber && (
            <p className="mt-3 text-xs text-taupe">
              Reference Order:{" "}
              <strong className="text-espresso">{failureState.orderNumber}</strong>
            </p>
          )}
          <p className="mt-2 text-xs text-emerald-700">
            Your cart items are still safely saved.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={handleRetryRazorpay}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-espresso px-7 py-3 text-sm font-medium text-ivory transition hover:bg-espresso/90 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              Retry payment
            </button>
            <button
              type="button"
              onClick={() => setView("form")}
              className="inline-flex cursor-pointer items-center justify-center rounded-full border border-champagne bg-white px-7 py-3 text-sm font-medium text-espresso transition hover:border-espresso"
            >
              Change payment method
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---- Verifying overlay state ----
  if (verifying) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <Loader label="Verifying your payment securely with Razorpay..." />
        <p className="mt-2 text-xs text-taupe">
          Please do not refresh or close this tab.
        </p>
      </section>
    );
  }

  // ---- Loading / Empty Cart Guard ----
  if (cartLoading || addressesLoading) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-16">
        <Loader label="Preparing checkout..." />
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-dashed border-champagne bg-white px-6 py-14">
          <ShoppingBag className="mx-auto size-10 text-taupe/60" />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-espresso">
            Your cart is empty
          </h1>
          <p className="mt-1 text-sm text-taupe">
            Add your favorite handcrafted pieces before checking out.
          </p>
          <Link
            to="/collections"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-medium text-ivory hover:bg-espresso/90"
          >
            Browse collections <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6">
        <Link
          to="/cart"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-taupe hover:text-espresso"
        >
          <ArrowLeft className="size-3.5" /> Back to cart
        </Link>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-espresso sm:text-4xl">
          Checkout
        </h1>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        {/* Left Column: Address + Payment Method */}
        <div className="space-y-6">
          {/* 1. Delivery Address */}
          <div className="rounded-3xl border border-champagne bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-champagne/70 pb-4">
              <div className="flex items-center gap-2.5">
                <MapPin className="size-5 text-gold-dark" />
                <h2 className="font-serif text-2xl font-semibold text-espresso">
                  Delivery Address
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAddressModalOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-champagne bg-cream/50 px-4 py-1.5 text-xs font-semibold text-espresso transition hover:border-espresso"
              >
                <Plus className="size-3.5" /> Add new address
              </button>
            </div>

            {addresses.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-taupe">
                  No saved addresses yet. Add your Indian shipping address to proceed.
                </p>
                <button
                  type="button"
                  onClick={() => setAddressModalOpen(true)}
                  className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-5 py-2.5 text-sm font-medium text-ivory hover:bg-espresso/90"
                >
                  <Plus className="size-4" /> Add shipping address
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((address) => {
                  const isSelected = selectedAddressId === address.id;
                  return (
                    <label
                      key={address.id}
                      className={`cursor-pointer rounded-2xl border p-4 transition ${
                        isSelected
                          ? "border-espresso bg-cream/40 ring-1 ring-espresso"
                          : "border-champagne bg-white hover:border-gold-dark"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="deliveryAddress"
                            checked={isSelected}
                            onChange={() => setSelectedAddressId(address.id)}
                            className="size-4 accent-[#221c18]"
                          />
                          <span className="text-sm font-semibold text-espresso">
                            {address.fullName}
                          </span>
                        </div>
                        <span className="rounded-full bg-cream px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-taupe">
                          {address.label || "Home"}
                        </span>
                      </div>

                      <p className="mt-2 pl-6 text-xs leading-relaxed text-taupe">
                        {address.addressLine1}
                        {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                        {address.landmark ? ` (Near ${address.landmark})` : ""}
                        <br />
                        {address.city}, {address.state} – {address.postalCode}
                        <br />
                        Phone: +91 {address.phone}
                      </p>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Order Notes */}
            <div className="mt-5">
              <label
                htmlFor="checkout-notes"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
              >
                Gift Note / Delivery Instructions{" "}
                <span className="font-normal normal-case">(optional)</span>
              </label>
              <textarea
                id="checkout-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Leave with security, or include a short gift note..."
                className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none"
              />
            </div>
          </div>

          {/* 2. Payment Method Toggle */}
          <div className="rounded-3xl border border-champagne bg-white p-5 sm:p-6">
            <h2 className="border-b border-champagne/70 pb-4 font-serif text-2xl font-semibold text-espresso">
              Payment Method
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("RAZORPAY")}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  paymentMethod === "RAZORPAY"
                    ? "border-espresso bg-cream/40 ring-1 ring-espresso"
                    : "border-champagne bg-white hover:border-gold-dark"
                }`}
              >
                <CreditCard className="mt-0.5 size-5 shrink-0 text-gold-dark" />
                <div>
                  <p className="text-sm font-semibold text-espresso">
                    Razorpay Online
                  </p>
                  <p className="mt-0.5 text-xs text-taupe">
                    UPI, Credit/Debit Cards, Netbanking &amp; Wallets
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("COD")}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  paymentMethod === "COD"
                    ? "border-espresso bg-cream/40 ring-1 ring-espresso"
                    : "border-champagne bg-white hover:border-gold-dark"
                }`}
              >
                <Banknote className="mt-0.5 size-5 shrink-0 text-gold-dark" />
                <div>
                  <p className="text-sm font-semibold text-espresso">
                    Cash on Delivery
                  </p>
                  <p className="mt-0.5 text-xs text-taupe">
                    Pay in cash or UPI when your parcel arrives
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Summary + CTA */}
        <div className="space-y-4 lg:sticky lg:top-24">
          <CheckoutSummary
            items={items}
            subtotal={subtotal}
            shipping={shippingFee}
            total={totalAmount}
            paymentMethod={paymentMethod}
          />

          <button
            type="button"
            disabled={submitting || !selectedAddress}
            onClick={handlePlaceOrder}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-espresso px-6 py-3.5 text-sm font-semibold text-ivory shadow-sm transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {paymentMethod === "COD" ? "Placing order..." : "Opening Razorpay..."}
              </>
            ) : (
              <>
                <ShieldCheck className="size-4" />
                {paymentMethod === "COD"
                  ? `Place COD Order · ${formatCurrency(totalAmount)}`
                  : `Pay ${formatCurrency(totalAmount)} with Razorpay`}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add Address Modal */}
      <AddressModal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        onSave={handleSaveAddress}
        saving={savingAddress}
        defaultName={user?.name || ""}
        isFirstAddress={addresses.length === 0}
      />
    </section>
  );
}