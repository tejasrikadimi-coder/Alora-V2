import { useState } from "react";
import {
  ArrowLeft,
  LayoutDashboard,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  X,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";

const ADMIN_NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products & Stock", icon: Package },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag },
];

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const renderNavLinks = (onNavigate) => (
    <nav className="space-y-1.5" aria-label="Admin navigation">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-gold/20 text-gold"
                  : "text-ivory/80 hover:bg-white/10 hover:text-ivory"
              }`
            }
          >
            <Icon className="size-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-ivory text-espresso lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop Sidebar */}
      <aside className="hidden flex-col justify-between border-r border-champagne bg-espresso px-5 py-6 text-ivory lg:flex">
        <div>
          <Link to="/admin" className="flex items-center gap-2.5 px-2 pb-6">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-gold/20 text-gold">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <p className="font-serif text-xl font-semibold leading-none tracking-wide">
                Alora
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ivory/60">
                Admin Atelier
              </p>
            </div>
          </Link>

          {renderNavLinks()}
        </div>

        <div className="space-y-4 border-t border-ivory/15 pt-5">
          <div className="px-2">
            <p className="truncate text-sm font-medium text-ivory">
              {user?.name || "Admin"}
            </p>
            <p className="truncate text-xs text-ivory/60">{user?.email}</p>
          </div>
          <Link
            to="/"
            className="flex items-center gap-2 rounded-xl border border-ivory/20 px-3.5 py-2 text-xs font-medium text-ivory/85 transition hover:border-gold hover:text-gold"
          >
            <ArrowLeft className="size-3.5" />
            Back to storefront
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
        >
          <div
            className="fixed inset-0 bg-espresso/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative flex w-64 flex-col justify-between bg-espresso px-5 py-6 text-ivory shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-6">
                <span className="font-serif text-xl font-semibold text-ivory">
                  Alora Admin
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close admin menu"
                  className="rounded-full p-1.5 text-ivory/75 hover:bg-white/10"
                >
                  <X className="size-5" />
                </button>
              </div>
              {renderNavLinks(() => setSidebarOpen(false))}
            </div>

            <Link
              to="/"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2 rounded-xl border border-ivory/20 px-3.5 py-2 text-xs font-medium text-ivory/85"
            >
              <ArrowLeft className="size-3.5" />
              Back to storefront
            </Link>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-champagne bg-white/95 px-4 py-4 backdrop-blur-xs sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open admin menu"
                className="inline-flex size-9 items-center justify-center rounded-xl border border-champagne text-espresso lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <div>
                <h1 className="font-serif text-2xl font-semibold text-espresso sm:text-3xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="mt-0.5 text-xs text-taupe sm:text-sm">{subtitle}</p>
                )}
              </div>
            </div>

            {actions && <div className="flex items-center gap-2.5">{actions}</div>}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
