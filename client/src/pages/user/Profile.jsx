import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Heart,
  Home,
  Loader2,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { refreshAccessToken } from "../../api/axiosInstance.js";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  getProfile,
  setDefaultAddress,
  updateAddress,
  updateProfile,
} from "../../api/userApi.js";
import AddressModal from "../../components/order/AddressModal.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const MAX_ADDRESSES = 10;

function normalizePhoneInput(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

function formatIndianDate(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function LabelIcon({ label }) {
  if (label === "Work") return <Briefcase className="h-3.5 w-3.5" />;
  if (label === "Home") return <Home className="h-3.5 w-3.5" />;
  return <MapPin className="h-3.5 w-3.5" />;
}

export default function Profile() {
  const { user: authUser } = useAuth();

  const [profile, setProfile] = useState(authUser || null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState("");

  const [form, setForm] = useState({
    name: authUser?.name || "",
    phone: authUser?.phone || "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: "", message: "" });

  const [addresses, setAddresses] = useState([]);
  const [addrLoading, setAddrLoading] = useState(true);
  const [addrError, setAddrError] = useState("");
  const [addrBanner, setAddrBanner] = useState({ type: "", message: "" });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [defaultBusyId, setDefaultBusyId] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState("");
  const [deleteBusyId, setDeleteBusyId] = useState("");

  const loadProfileData = useCallback(async () => {
    setProfileLoading(true);
    setProfileLoadError("");
    try {
      const response = await getProfile();
      const loadedUser = response?.data?.data?.user || response?.data?.user || null;
      if (loadedUser) {
        setProfile(loadedUser);
        setForm({
          name: loadedUser.name || "",
          phone: loadedUser.phone || "",
        });
      }
    } catch (err) {
      setProfileLoadError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not load your profile details."
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const loadAddressesData = useCallback(async () => {
    setAddrLoading(true);
    setAddrError("");
    try {
      const response = await getAddresses();
      const list = response?.data?.data?.addresses ?? response?.data?.addresses ?? [];
      setAddresses(Array.isArray(list) ? list : []);
    } catch (err) {
      setAddrError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not load your saved addresses."
      );
    } finally {
      setAddrLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
    loadAddressesData();
  }, [loadProfileData, loadAddressesData]);

  const isDirty = useMemo(() => {
    const baseName = (profile?.name || "").trim();
    const basePhone = (profile?.phone || "").trim();
    return form.name.trim() !== baseName || form.phone.trim() !== basePhone;
  }, [form, profile]);

  const handleProfileFieldChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: "" }));
    if (profileFeedback.message) setProfileFeedback({ type: "", message: "" });
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileFeedback({ type: "", message: "" });

    const nextErrors = {};
    const trimmedName = form.name.trim();
    const rawPhone = form.phone.trim();
    let normalizedPhone = null;

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.name = "Please enter your name (2 to 100 characters).";
    }
    if (rawPhone !== "") {
      const digits = normalizePhoneInput(rawPhone);
      if (!/^[6-9]\d{9}$/.test(digits)) {
        nextErrors.phone = "Enter a valid 10-digit Indian mobile number.";
      } else {
        normalizedPhone = digits;
      }
    }

    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingProfile(true);
    try {
      const response = await updateProfile({
        name: trimmedName,
        phone: normalizedPhone,
      });
      const updatedUser = response?.data?.data?.user || response?.data?.user;
      if (updatedUser) {
        setProfile((prev) => ({ ...prev, ...updatedUser }));
        setForm({
          name: updatedUser.name || "",
          phone: updatedUser.phone || "",
        });
      }
      // Refresh AuthContext session silently so Navbar reflects the updated name
      refreshAccessToken().catch(() => {});
      setProfileFeedback({
        type: "success",
        message: "Your profile details have been saved.",
      });
    } catch (err) {
      setProfileFeedback({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not update your profile. Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleOpenAddModal = () => {
    setAddrBanner({ type: "", message: "" });
    setEditingAddress(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (address) => {
    setAddrBanner({ type: "", message: "" });
    setEditingAddress(address);
    setModalOpen(true);
  };

  const handleSaveAddress = async (payload) => {
    setSavingAddress(true);
    try {
      let response;
      if (editingAddress?.id) {
        response = await updateAddress(editingAddress.id, payload);
      } else {
        response = await createAddress(payload);
      }

      const nextList = response?.data?.data?.addresses;
      if (Array.isArray(nextList)) {
        setAddresses(nextList);
      } else {
        await loadAddressesData();
      }

      setModalOpen(false);
      setEditingAddress(null);
      setAddrBanner({
        type: "success",
        message: editingAddress
          ? "Shipping address updated."
          : "New shipping address saved.",
      });
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSetDefault = async (addressId) => {
    setDefaultBusyId(addressId);
    setAddrBanner({ type: "", message: "" });
    try {
      const response = await setDefaultAddress(addressId);
      const nextList = response?.data?.data?.addresses;
      if (Array.isArray(nextList)) {
        setAddresses(nextList);
      } else {
        await loadAddressesData();
      }
      setAddrBanner({
        type: "success",
        message: "Default shipping address updated.",
      });
    } catch (err) {
      setAddrBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not update default address.",
      });
    } finally {
      setDefaultBusyId("");
    }
  };

  const handleDeleteAddress = async (addressId) => {
    setDeleteBusyId(addressId);
    setAddrBanner({ type: "", message: "" });
    try {
      const response = await deleteAddress(addressId);
      const nextList = response?.data?.data?.addresses;
      if (Array.isArray(nextList)) {
        setAddresses(nextList);
      } else {
        await loadAddressesData();
      }
      setDeleteConfirmId("");
      setAddrBanner({
        type: "success",
        message: "Shipping address removed.",
      });
    } catch (err) {
      setAddrBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not delete this address.",
      });
    } finally {
      setDeleteBusyId("");
    }
  };

  const displayUser = profile || authUser;
  const initial = (displayUser?.name?.charAt(0) || displayUser?.email?.charAt(0) || "A").toUpperCase();
  const memberSince = formatIndianDate(displayUser?.createdAt);
  const atAddressLimit = addresses.length >= MAX_ADDRESSES;

  return (
    <div className="bg-ivory text-espresso">
      {/* Header Band */}
      <section className="border-b border-champagne bg-espresso px-6 py-14 text-ivory">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-gold/20 font-serif text-3xl font-semibold text-gold">
              {initial}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                My Account
              </p>
              <h1 className="mt-1 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
                {displayUser?.name || "Customer Profile"}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ivory/75">
                {displayUser?.email && <span>{displayUser.email}</span>}
                {memberSince && (
                  <>
                    <span className="text-ivory/35">&middot;</span>
                    <span>Member since {memberSince}</span>
                  </>
                )}
                {displayUser?.role === "ADMIN" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">
                    <ShieldCheck className="h-3 w-3" />
                    Admin
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 bg-ivory/10 px-4 py-2 text-xs font-medium text-ivory transition hover:border-gold hover:text-gold"
            >
              <Package className="h-3.5 w-3.5" />
              My Orders
            </Link>
            <Link
              to="/wishlist"
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 bg-ivory/10 px-4 py-2 text-xs font-medium text-ivory transition hover:border-gold hover:text-gold"
            >
              <Heart className="h-3.5 w-3.5" />
              Wishlist
            </Link>
            <Link
              to="/cart"
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 bg-ivory/10 px-4 py-2 text-xs font-medium text-ivory transition hover:border-gold hover:text-gold"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Cart
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <section className="mx-auto grid max-w-6xl gap-8 px-6 py-12 lg:grid-cols-12">
        {/* Left: Personal Details Editor */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-champagne bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-center gap-3 border-b border-champagne pb-4">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-cream text-gold-dark">
                <User className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-espresso">
                  Personal Details
                </h2>
                <p className="text-xs text-taupe">Manage your name and contact number</p>
              </div>
            </div>

            {profileLoading ? (
              <div className="mt-6 space-y-4">
                <div className="h-11 animate-pulse rounded-xl bg-cream" />
                <div className="h-11 animate-pulse rounded-xl bg-cream" />
                <div className="h-11 animate-pulse rounded-xl bg-cream" />
              </div>
            ) : profileLoadError ? (
              <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                <p>{profileLoadError}</p>
                <button
                  type="button"
                  onClick={loadProfileData}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            ) : (
              <form onSubmit={handleProfileSubmit} noValidate className="mt-6 space-y-5">
                {profileFeedback.message && (
                  <div
                    role={profileFeedback.type === "error" ? "alert" : "status"}
                    className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                      profileFeedback.type === "error"
                        ? "border-red-200 bg-red-50 text-red-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {profileFeedback.type === "error" ? (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{profileFeedback.message}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                  >
                    Full Name *
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={form.name}
                    onChange={handleProfileFieldChange("name")}
                    placeholder="Your full name"
                    className={`mt-1.5 w-full rounded-xl border px-4 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:border-gold-dark focus:outline-none ${
                      formErrors.name
                        ? "border-red-400 bg-red-50/40"
                        : "border-champagne bg-ivory/60"
                    }`}
                  />
                  {formErrors.name && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.name}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                  >
                    Email Address
                  </label>
                  <div className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-champagne bg-cream/60 px-4 py-3 text-sm text-taupe">
                    <Mail className="h-4 w-4 shrink-0 text-gold-dark" />
                    <span className="truncate">{profile?.email || ""}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-taupe">
                    Email is tied to your login and order notifications.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="profile-phone"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-taupe"
                  >
                    Phone Number <span className="font-normal normal-case">(optional)</span>
                  </label>
                  <div
                    className={`mt-1.5 flex overflow-hidden rounded-xl border bg-ivory/60 focus-within:border-gold-dark ${
                      formErrors.phone ? "border-red-400 bg-red-50/40" : "border-champagne"
                    }`}
                  >
                    <span className="flex items-center border-r border-champagne bg-cream/70 px-3 text-xs font-semibold text-taupe">
                      +91
                    </span>
                    <input
                      id="profile-phone"
                      type="tel"
                      inputMode="tel"
                      value={form.phone}
                      onChange={handleProfileFieldChange("phone")}
                      placeholder="9876543210"
                      className="w-full bg-transparent px-3 py-3 text-sm text-espresso placeholder:text-taupe/60 focus:outline-none"
                    />
                  </div>
                  {formErrors.phone && (
                    <p className="mt-1 text-xs text-red-700">{formErrors.phone}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile || !isDirty}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-espresso px-6 py-3 text-sm font-semibold text-ivory transition hover:bg-espresso/90 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {savingProfile ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </button>

                  {isDirty && (
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => {
                        setForm({
                          name: profile?.name || "",
                          phone: profile?.phone || "",
                        });
                        setFormErrors({});
                        setProfileFeedback({ type: "", message: "" });
                      }}
                      className="cursor-pointer rounded-full border border-champagne px-5 py-3 text-sm font-medium text-espresso transition hover:border-espresso"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {profile?._count && (
            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
                <p className="font-serif text-3xl font-semibold text-espresso">
                  {profile._count.orders ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                  Orders
                </p>
              </div>
              <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
                <p className="font-serif text-3xl font-semibold text-espresso">
                  {addresses.length}
                </p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                  Addresses
                </p>
              </div>
              <div className="rounded-2xl border border-champagne bg-cream/65 p-4 text-center">
                <p className="font-serif text-3xl font-semibold text-espresso">
                  {profile._count.wishlistItems ?? 0}
                </p>
                <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-taupe">
                  Wishlist
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right: Address Book Manager */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-champagne bg-white p-6 shadow-xs sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-champagne pb-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-cream text-gold-dark">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-espresso">
                    Saved Addresses
                  </h2>
                  <p className="text-xs text-taupe">
                    {addresses.length} of {MAX_ADDRESSES} shipping addresses saved
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={atAddressLimit}
                onClick={handleOpenAddModal}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-espresso transition hover:bg-[#c59b4f] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                Add Address
              </button>
            </div>

            {addrBanner.message && (
              <div
                role={addrBanner.type === "error" ? "alert" : "status"}
                className={`mt-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                  addrBanner.type === "error"
                    ? "border-red-200 bg-red-50 text-red-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {addrBanner.type === "error" ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{addrBanner.message}</span>
              </div>
            )}

            {addrLoading && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-48 animate-pulse rounded-2xl border border-champagne bg-cream/60"
                  />
                ))}
              </div>
            )}

            {!addrLoading && addrError && (
              <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
                <p>{addrError}</p>
                <button
                  type="button"
                  onClick={loadAddressesData}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            )}

            {!addrLoading && !addrError && addresses.length === 0 && (
              <div className="mt-6 rounded-2xl border border-dashed border-champagne bg-ivory/70 px-6 py-12 text-center">
                <MapPin className="mx-auto h-9 w-9 text-gold-dark/80" />
                <h3 className="mt-3 font-serif text-2xl font-semibold text-espresso">
                  No saved addresses yet
                </h3>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-taupe">
                  Save your home or work delivery details for faster checkout on future Alora
                  orders.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-medium text-ivory transition hover:bg-espresso/90"
                >
                  <Plus className="h-4 w-4" />
                  Add Your First Address
                </button>
              </div>
            )}

            {!addrLoading && !addrError && addresses.length > 0 && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {addresses.map((address) => {
                  const isDefault = Boolean(address.isDefault);
                  const isSettingDefault = defaultBusyId === address.id;
                  const isConfirmingDelete = deleteConfirmId === address.id;
                  const isDeleting = deleteBusyId === address.id;

                  return (
                    <article
                      key={address.id}
                      className={`flex flex-col rounded-2xl border p-5 transition ${
                        isDefault
                          ? "border-gold bg-cream/55 shadow-xs"
                          : "border-champagne bg-ivory/55"
                      }`}
                    >
                      {/* Top Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-espresso">
                          <LabelIcon label={address.label} />
                          {address.label || "Home"}
                        </span>

                        {isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gold/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-dark">
                            <Star className="h-3 w-3 fill-gold-dark text-gold-dark" />
                            Default
                          </span>
                        )}
                      </div>

                      {/* Address Body */}
                      <div className="mt-4 flex-1 space-y-1 text-sm text-espresso/90">
                        <p className="font-semibold text-espresso">{address.fullName}</p>
                        <p className="leading-relaxed text-taupe">
                          {address.addressLine1}
                          {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                        </p>
                        {address.landmark && (
                          <p className="text-xs text-taupe">Landmark: {address.landmark}</p>
                        )}
                        <p className="leading-relaxed text-taupe">
                          {address.city}, {address.state} &ndash;{" "}
                          <span className="font-medium text-espresso">{address.postalCode}</span>
                        </p>
                        <p className="pt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-espresso/85">
                          <Phone className="h-3.5 w-3.5 text-gold-dark" />
                          +91 {address.phone}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="mt-5 border-t border-champagne pt-3.5">
                        {isConfirmingDelete ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-red-800">
                              Delete this address?
                            </span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setDeleteConfirmId("")}
                                className="cursor-pointer rounded-full border border-champagne bg-white px-3 py-1 text-xs font-medium text-espresso hover:border-espresso"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDeleteAddress(address.id)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  "Delete"
                                )}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(address)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-champagne bg-white px-3 py-1.5 text-xs font-medium text-espresso transition hover:border-gold-dark hover:text-gold-dark"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(address.id)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-champagne bg-white px-3 py-1.5 text-xs font-medium text-taupe transition hover:border-red-300 hover:text-red-700"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            </div>

                            {!isDefault && (
                              <button
                                type="button"
                                disabled={isSettingDefault}
                                onClick={() => handleSetDefault(address.id)}
                                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-gold-dark transition hover:text-espresso disabled:opacity-50"
                              >
                                {isSettingDefault ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  "Set as Default"
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Reusable Add / Edit Address Modal */}
      <AddressModal
        open={modalOpen}
        onClose={() => {
          if (!savingAddress) {
            setModalOpen(false);
            setEditingAddress(null);
          }
        }}
        onSave={handleSaveAddress}
        initialAddress={editingAddress}
        saving={savingAddress}
        defaultName={profile?.name || ""}
        defaultPhone={profile?.phone || ""}
        isFirstAddress={!editingAddress && addresses.length === 0}
        isOnlyDefault={Boolean(editingAddress?.isDefault && addresses.length === 1)}
      />
    </div>
  );
}