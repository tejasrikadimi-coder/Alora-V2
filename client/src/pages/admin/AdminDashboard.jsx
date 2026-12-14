import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  IndianRupee,
  MessageSquare,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { getAdminStats } from "../../api/adminApi.js";
import AdminLayout from "../../components/admin/AdminLayout.jsx";
import Loader from "../../components/common/Loader.jsx";
import { formatCurrency } from "../../utils/currency.js";

const STATUS_BADGE = {
  PLACED: "bg-stone-100 text-stone-700",
  CONFIRMED: "bg-blue-50 text-blue-700",
  CRAFTING: "bg-amber-50 text-amber-800",
  SHIPPED: "bg-indigo-50 text-indigo-700",
  OUT_FOR_DELIVERY: "bg-purple-50 text-purple-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-red-50 text-red-700",
};

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getAdminStats();
      setStats(response.data?.data ?? response.data);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          "Unable to load dashboard analytics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const kpiCards = stats
    ? [
        {
          label: "Paid Revenue",
          value: formatCurrency(stats.revenue?.totalPaid ?? 0),
          hint: `Pending COD: ${formatCurrency(stats.revenue?.pendingCod ?? 0)}`,
          icon: IndianRupee,
          accent: "bg-emerald-50 text-emerald-700",
        },
        {
          label: "Total Orders",
          value: stats.orders?.total ?? 0,
          hint: `${stats.orders?.delivered ?? 0} delivered`,
          icon: ShoppingBag,
          accent: "bg-amber-50 text-amber-800",
        },
        {
          label: "Active Orders",
          value: stats.orders?.active ?? 0,
          hint: `${stats.orders?.cancelled ?? 0} cancelled`,
          icon: Truck,
          accent: "bg-blue-50 text-blue-700",
        },
        {
          label: "Products",
          value: stats.products?.active ?? 0,
          hint: `${stats.products?.outOfStock ?? 0} out of stock`,
          icon: Package,
          accent: "bg-cream text-espresso",
        },
        {
          label: "Customers",
          value: stats.customers?.total ?? 0,
          hint: `${stats.reviews?.total ?? 0} verified reviews`,
          icon: Users,
          accent: "bg-purple-50 text-purple-700",
        },
        {
          label: "Custom Inquiries",
          value: stats.inquiries?.pending ?? 0,
          hint: `${stats.inquiries?.total ?? 0} total received`,
          icon: MessageSquare,
          accent: "bg-rose-50 text-rose-700",
        },
      ]
    : [];

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Live overview of sales, inventory, and customer activity"
      actions={
        <button
          type="button"
          onClick={loadStats}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-champagne bg-white px-4 py-2 text-xs font-semibold text-espresso transition hover:border-espresso disabled:opacity-50"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      }
    >
      {loading && !stats ? (
        <div className="py-20">
          <Loader label="Loading dashboard metrics..." />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-6 py-12 text-center"
        >
          <AlertCircle className="size-8 text-red-600" />
          <p className="mt-3 text-sm font-medium text-red-800">{error}</p>
          <button
            type="button"
            onClick={loadStats}
            className="mt-4 rounded-full bg-espresso px-5 py-2 text-xs font-semibold text-ivory"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Top 6 KPI Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.label}
                  className="flex items-start justify-between rounded-2xl border border-champagne bg-white p-5 shadow-xs"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-taupe">
                      {card.label}
                    </p>
                    <p className="mt-2 font-serif text-3xl font-semibold text-espresso">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-taupe">{card.hint}</p>
                  </div>
                  <span
                    className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${card.accent}`}
                  >
                    <Icon className="size-5" />
                  </span>
                </article>
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
            {/* Recent Orders */}
            <section className="overflow-hidden rounded-2xl border border-champagne bg-white">
              <div className="flex items-center justify-between border-b border-champagne/70 px-5 py-4">
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  Recent Orders
                </h2>
                <Link
                  to="/admin/orders"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-espresso"
                >
                  View all <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {(stats.recentOrders || []).length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-taupe">
                  No orders placed yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-champagne/70 bg-cream/40 text-[11px] uppercase tracking-wider text-taupe">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Order</th>
                        <th className="px-5 py-3 font-semibold">Customer</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-champagne/60">
                      {stats.recentOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-cream/25">
                          <td className="px-5 py-3 font-semibold text-espresso">
                            {order.orderNumber}
                          </td>
                          <td className="px-5 py-3 text-taupe">
                            {order.customer?.name || order.shippingAddress?.name || "—"}
                          </td>
                          <td className="px-5 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                STATUS_BADGE[order.status] || "bg-stone-100 text-stone-700"
                              }`}
                            >
                              {order.status.replaceAll("_", " ")}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right font-medium text-espresso">
                            {formatCurrency(order.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Low Stock Alerts */}
            <section className="overflow-hidden rounded-2xl border border-champagne bg-white">
              <div className="flex items-center justify-between border-b border-champagne/70 px-5 py-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="size-4 text-amber-700" />
                  <h2 className="font-serif text-xl font-semibold text-espresso">
                    Low Stock Alerts
                  </h2>
                </div>
                <Link
                  to="/admin/products"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:text-espresso"
                >
                  Manage <ArrowRight className="size-3.5" />
                </Link>
              </div>

              {(stats.products?.lowStockItems || []).length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-emerald-700">
                  All active pieces are well stocked!
                </p>
              ) : (
                <ul className="divide-y divide-champagne/60">
                  {stats.products.lowStockItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-espresso">
                          {item.name}
                        </p>
                        <p className="text-xs text-taupe">
                          {formatCurrency(item.price)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          item.stock === 0
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {item.stock === 0 ? "Out of stock" : `${item.stock} left`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}