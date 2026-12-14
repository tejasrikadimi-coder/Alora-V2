import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  createProduct,
  deleteProduct,
  updateProduct,
} from "../../api/adminApi.js";
import { getProducts } from "../../api/productApi.js";
import AdminLayout from "../../components/admin/AdminLayout.jsx";
import Loader from "../../components/common/Loader.jsx";
import { formatCurrency } from "../../utils/currency.js";

const EMPTY_FORM = {
  name: "",
  category: "",
  price: "",
  stock: "0",
  description: "",
  imageUrl: "",
  isActive: true,
};

function stripCategoryPrefix(rawDescription) {
  if (!rawDescription) return "";
  return rawDescription.replace(/^Category:\s*[^|]+\|\s*/i, "").trim();
}

export default function ManageProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all"); // all | low | out
  const [busyId, setBusyId] = useState(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Multi-image preview list: { id, file?, previewUrl, isPrimary, existing? }
  const [imagePreviews, setImagePreviews] = useState([]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getProducts({ page: 1, limit: 50 });
      const payload = response.data?.data ?? response.data ?? {};
      setProducts(Array.isArray(payload.products) ? payload.products : []);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Unable to load inventory."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Revoke object URLs on modal close
  const cleanupPreviews = useCallback((list) => {
    list.forEach((item) => {
      if (item.file && item.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
  }, []);

  function openCreateModal() {
    cleanupPreviews(imagePreviews);
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setImagePreviews([]);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(product) {
    cleanupPreviews(imagePreviews);
    setEditingProduct(product);
    setForm({
      name: product.name || "",
      category: product.category || "",
      price: String(product.price ?? ""),
      stock: String(product.stock ?? 0),
      description: stripCategoryPrefix(product.description),
      imageUrl: product.imageUrl || "",
      isActive: product.isActive !== false,
    });
    setImagePreviews(
      product.imageUrl
        ? [
            {
              id: `existing-${product.id}`,
              previewUrl: product.imageUrl,
              isPrimary: true,
              existing: true,
            },
          ]
        : []
    );
    setFormError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    cleanupPreviews(imagePreviews);
    setModalOpen(false);
    setEditingProduct(null);
    setFormError("");
  }

  function handleSelectImages(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const newEntries = files.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
      isPrimary: false,
      existing: false,
    }));

    setImagePreviews((prev) => {
      const merged = [...prev, ...newEntries];
      if (!merged.some((item) => item.isPrimary) && merged.length > 0) {
        merged[0].isPrimary = true;
      }
      return merged;
    });
    event.target.value = "";
  }

  function handleSetPrimary(id) {
    setImagePreviews((prev) =>
      prev.map((item) => ({ ...item, isPrimary: item.id === id }))
    );
  }

  function handleRemovePreview(id) {
    setImagePreviews((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.file && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      const next = prev.filter((item) => item.id !== id);
      if (next.length > 0 && !next.some((item) => item.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  }

  async function handleSaveProduct(event) {
    event.preventDefault();
    setFormError("");

    const name = form.name.trim();
    const price = Number(form.price);
    const stock = Number.parseInt(form.stock, 10);

    if (name.length < 2) {
      setFormError("Product name must be at least 2 characters.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Price must be a positive number.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setFormError("Stock must be a whole number (0 or higher).");
      return;
    }

    const primaryPreview =
      imagePreviews.find((img) => img.isPrimary) || imagePreviews[0] || null;

    const formData = new FormData();
    formData.append("name", name);
    if (form.category.trim()) formData.append("category", form.category.trim());
    formData.append("price", String(price));
    formData.append("stock", String(stock));
    if (form.description.trim()) {
      formData.append("description", form.description.trim());
    }
    formData.append("isActive", String(Boolean(form.isActive)));

    if (primaryPreview?.file) {
      formData.append("image", primaryPreview.file);
    } else if (form.imageUrl.trim() && !primaryPreview) {
      formData.append("imageUrl", form.imageUrl.trim());
    }

    setSaving(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, formData);
        setNotice(`Updated "${name}" successfully.`);
      } else {
        await createProduct(formData);
        setNotice(`Created "${name}" successfully.`);
      }
      closeModal();
      await loadProducts();
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not save product. Please check all fields."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustStock(product, delta) {
    const nextStock = Math.max(0, (Number(product.stock) || 0) + delta);
    if (nextStock === product.stock) return;

    setBusyId(product.id);
    setNotice("");
    setError("");
    try {
      await updateProduct(product.id, { stock: nextStock });
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? { ...item, stock: nextStock, inStock: nextStock > 0 }
            : item
        )
      );
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not update stock."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteProduct(product) {
    const confirmed = window.confirm(
      `Delete "${product.name}"? Products linked to past orders cannot be deleted and should be archived instead.`
    );
    if (!confirmed) return;

    setBusyId(product.id);
    setNotice("");
    setError("");
    try {
      await deleteProduct(product.id);
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      setNotice(`Deleted "${product.name}".`);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Could not delete product."
      );
    } finally {
      setBusyId(null);
    }
  }

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name?.toLowerCase().includes(term) ||
        product.category?.toLowerCase().includes(term);

      const stock = Number(product.stock) || 0;
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "out" && stock === 0) ||
        (stockFilter === "low" && stock > 0 && stock <= 5);

      return matchesSearch && matchesStock;
    });
  }, [products, search, stockFilter]);

  return (
    <AdminLayout
      title="Products & Inventory"
      subtitle="Add pieces, manage Cloudinary photos, and adjust live stock counts"
      actions={
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-5 py-2.5 text-xs font-semibold text-ivory transition hover:bg-espresso/90"
        >
          <Plus className="size-4" /> Add Product
        </button>
      }
    >
      <div className="space-y-5">
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="size-4 shrink-0" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-taupe" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or category..."
              className="w-full rounded-full border border-champagne bg-white py-2.5 pl-10 pr-4 text-sm text-espresso outline-none focus:border-gold-dark"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "all", label: "All items" },
              { id: "low", label: "Low stock (1–5)" },
              { id: "out", label: "Out of stock" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id)}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  stockFilter === tab.id
                    ? "border-espresso bg-espresso text-ivory"
                    : "border-champagne bg-white text-espresso hover:border-gold-dark"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inventory Table */}
        {loading ? (
          <div className="py-16">
            <Loader label="Loading inventory..." />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-champagne bg-white px-6 py-16 text-center">
            <Package className="size-9 text-taupe/60" />
            <p className="mt-3 text-sm font-medium text-espresso">
              No matching products found
            </p>
            <p className="mt-1 text-xs text-taupe">
              Try adjusting your search or add a new jewelry piece.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-champagne bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-champagne/80 bg-cream/50 text-[11px] uppercase tracking-wider text-taupe">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Product</th>
                    <th className="px-5 py-3.5 font-semibold">Category</th>
                    <th className="px-5 py-3.5 font-semibold">Price</th>
                    <th className="px-5 py-3.5 font-semibold">Live Stock</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-champagne/60">
                  {filteredProducts.map((product) => {
                    const isBusy = busyId === product.id;
                    const stock = Number(product.stock) || 0;

                    return (
                      <tr
                        key={product.id}
                        className={`hover:bg-cream/25 ${isBusy ? "opacity-60" : ""}`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="size-11 shrink-0 overflow-hidden rounded-lg border border-champagne/70 bg-cream/50">
                              {product.imageUrl ? (
                                <img
                                  src={product.imageUrl}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-taupe">
                                  <Sparkles className="size-4" />
                                </div>
                              )}
                            </div>
                            <span className="max-w-[220px] truncate font-medium text-espresso">
                              {product.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-taupe">
                          {product.category || "Handcrafted Jewelry"}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-espresso">
                          {formatCurrency(product.price)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="inline-flex items-center rounded-full border border-champagne bg-cream/40">
                            <button
                              type="button"
                              disabled={isBusy || stock === 0}
                              onClick={() => handleAdjustStock(product, -1)}
                              aria-label={`Decrease stock for ${product.name}`}
                              className="flex size-7 cursor-pointer items-center justify-center rounded-l-full text-espresso hover:bg-champagne/60 disabled:opacity-35"
                            >
                              <Minus className="size-3" />
                            </button>
                            <span className="min-w-[30px] text-center text-xs font-semibold text-espresso">
                              {stock}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdjustStock(product, 1)}
                              aria-label={`Increase stock for ${product.name}`}
                              className="flex size-7 cursor-pointer items-center justify-center rounded-r-full text-espresso hover:bg-champagne/60 disabled:opacity-35"
                            >
                              <Plus className="size-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              stock === 0
                                ? "bg-red-50 text-red-700"
                                : stock <= 5
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {stock === 0
                              ? "Out of stock"
                              : stock <= 5
                                ? "Low stock"
                                : "In stock"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditModal(product)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-champagne text-espresso transition hover:border-espresso"
                            >
                              <Edit3 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteProduct(product)}
                              aria-label={`Delete ${product.name}`}
                              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-champagne text-taupe transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/65 p-4 backdrop-blur-xs"
          role="presentation"
          onClick={closeModal}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-champagne bg-ivory shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-champagne bg-espresso px-6 py-4 text-ivory">
              <h2 id="product-modal-title" className="font-serif text-2xl font-semibold">
                {editingProduct ? "Edit Product" : "Add New Product"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-full p-1.5 text-ivory/80 hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="overflow-y-auto px-6 py-6">
              {formError && (
                <div
                  role="alert"
                  className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g., Kundan Pearl Choker"
                    className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso outline-none focus:border-gold-dark"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                    Category
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="e.g., Necklaces, Earrings"
                    className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso outline-none focus:border-gold-dark"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                      Price (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={form.price}
                      onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                      placeholder="1499"
                      className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-3.5 py-2.5 text-sm text-espresso outline-none focus:border-gold-dark"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                      Stock *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.stock}
                      onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-3.5 py-2.5 text-sm text-espresso outline-none focus:border-gold-dark"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Materials, finish, and care details..."
                    className="mt-1.5 w-full rounded-xl border border-champagne bg-white px-4 py-2.5 text-sm text-espresso outline-none focus:border-gold-dark"
                  />
                </div>

                {/* Multi-Image Cloudinary Upload Preview */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-taupe">
                    Product Images (select one or more)
                  </label>
                  <p className="mt-0.5 text-[11px] text-taupe">
                    Click any thumbnail to mark it as the primary image uploaded to Cloudinary.
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-3">
                    {imagePreviews.map((img) => (
                      <div
                        key={img.id}
                        className={`group relative size-24 overflow-hidden rounded-xl border-2 ${
                          img.isPrimary ? "border-espresso" : "border-champagne"
                        }`}
                      >
                        <img
                          src={img.previewUrl}
                          alt="Product preview"
                          onClick={() => handleSetPrimary(img.id)}
                          className="h-full w-full cursor-pointer object-cover"
                        />
                        {img.isPrimary && (
                          <span className="absolute bottom-1 left-1 rounded bg-espresso/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-ivory">
                            Primary
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePreview(img.id)}
                          aria-label="Remove image"
                          className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-espresso/80 text-ivory opacity-90 hover:bg-red-700"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}

                    <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-champagne bg-white text-taupe transition hover:border-gold-dark hover:text-espresso">
                      <ImagePlus className="size-5" />
                      <span className="text-[10px] font-semibold uppercase">Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleSelectImages}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                    className="size-4 accent-[#221c18]"
                  />
                  <span className="text-sm font-medium text-espresso">
                    Active (visible in storefront catalog)
                  </span>
                </label>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-champagne pt-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="cursor-pointer rounded-full border border-champagne bg-white px-5 py-2.5 text-sm font-medium text-espresso"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-espresso px-6 py-2.5 text-sm font-semibold text-ivory hover:bg-espresso/90 disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingProduct ? (
                    "Save Changes"
                  ) : (
                    "Create Product"
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AdminLayout>
  );
}