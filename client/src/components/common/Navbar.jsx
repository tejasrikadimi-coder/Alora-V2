import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { useCart } from "../../context/CartContext.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";

function Badge({ count }) {
  if (!count || count <= 0) return null;
  const label = count > 99 ? "99+" : String(count);

  return (
    <span className="absolute -right-1.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-amber-800 px-1 text-[10px] font-semibold leading-[18px] text-white shadow-xs">
      {label}
    </span>
  );
}

const navLinks = [
  { to: "/collections", label: "Collections" },
  { to: "/about", label: "Our story" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { totalItems: cartCount } = useCart();
  const { totalItems: wishlistCount } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  const firstName = user?.name?.split(" ")[0] || "Account";
  const initial = (user?.name?.charAt(0) || user?.email?.charAt(0) || "A").toUpperCase();
  const linkClass = ({ isActive }) =>
    `text-sm transition-colors ${
      isActive ? "font-medium text-amber-900" : "text-stone-700 hover:text-amber-900"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#faf7f2]/95 backdrop-blur-md">
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6"
        aria-label="Primary navigation"
      >
        <Link
          to="/"
          className="text-xl font-semibold tracking-[0.18em] text-[#29231f] uppercase"
        >
          Alora
        </Link>

        {/* Desktop Links */}
        <div className="hidden items-center gap-7 md:flex">
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </div>

        {/* Right Utility Icons + Auth */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/wishlist"
            aria-label={`Wishlist (${wishlistCount} items)`}
            className="relative rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-200/60 hover:text-amber-900"
          >
            <Heart className="size-5" />
            <Badge count={wishlistCount} />
          </Link>

          <Link
            to="/cart"
            aria-label={`Cart (${cartCount} items)`}
            className="relative rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-200/60 hover:text-amber-900"
          >
            <ShoppingBag className="size-5" />
            <Badge count={cartCount} />
          </Link>

          {/* Desktop Auth Controls */}
          <div className="hidden items-center gap-2 md:flex">
            {isLoading ? (
              <div className="h-9 w-24 animate-pulse rounded-full bg-stone-200/80" />
            ) : isAuthenticated ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-stone-300/80 bg-white py-1 pl-1.5 pr-3 text-sm font-medium text-[#29231f] transition-colors hover:border-amber-800/50"
                >
                  <span className="flex size-7 items-center justify-center rounded-full bg-amber-900 text-xs font-semibold text-white">
                    {initial}
                  </span>
                  <span className="max-w-[100px] truncate">{firstName}</span>
                  <ChevronDown className="size-4 text-stone-500" />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-stone-200 bg-white py-1.5 shadow-lg"
                  >
                    <div className="border-b border-stone-100 px-4 py-2">
                      <p className="truncate text-sm font-medium text-[#29231f]">
                        {user?.name}
                      </p>
                      <p className="truncate text-xs text-stone-500">{user?.email}</p>
                    </div>

                    <Link
                      to="/profile"
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50"
                    >
                      <User className="size-4" /> Profile
                    </Link>
                    <Link
                      to="/orders"
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-stone-700 hover:bg-stone-50"
                    >
                      <Package className="size-4" /> My orders
                    </Link>
                    {user?.role === "ADMIN" && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-50"
                      >
                        <ShieldCheck className="size-4" /> Admin dashboard
                      </Link>
                    )}

                    <div className="my-1 border-t border-stone-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-3.5 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:text-amber-900"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#29231f] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-amber-900"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="rounded-lg p-2 text-stone-700 hover:bg-stone-200/60 md:hidden"
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-stone-200 bg-white px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="rounded-lg px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100"
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          <div className="mt-3 border-t border-stone-200 pt-3">
            {isLoading ? (
              <div className="h-10 animate-pulse rounded-lg bg-stone-100" />
            ) : isAuthenticated ? (
              <div className="flex flex-col gap-1">
                <div className="px-3 pb-2">
                  <p className="text-sm font-semibold text-[#29231f]">{user?.name}</p>
                  <p className="truncate text-xs text-stone-500">{user?.email}</p>
                </div>
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-100"
                >
                  <User className="size-4" /> Profile
                </Link>
                <Link
                  to="/orders"
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-100"
                >
                  <Package className="size-4" /> My orders
                </Link>
                {user?.role === "ADMIN" && (
                  <Link
                    to="/admin"
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-50"
                  >
                    <ShieldCheck className="size-4" /> Admin dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <LogOut className="size-4" /> Sign out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  to="/login"
                  className="rounded-lg border border-stone-300 px-4 py-2 text-center text-sm font-medium text-[#29231f]"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#29231f] px-4 py-2 text-center text-sm font-medium text-white"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}