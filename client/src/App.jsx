import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import ErrorBoundary from "./components/common/ErrorBoundary.jsx";
import Footer from "./components/common/Footer.jsx";
import Navbar from "./components/common/Navbar.jsx";
import ProtectedRoute from "./components/common/ProtectedRoute.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { WishlistProvider } from "./context/WishlistContext.jsx";
import About from "./pages/storefront/About.jsx";
import Collections from "./pages/storefront/Collections.jsx";
import Contact from "./pages/storefront/Contact.jsx";
import Home from "./pages/storefront/Home.jsx";
import Legal from "./pages/storefront/Legal.jsx";
import ProductDetails from "./pages/storefront/ProductDetails.jsx";
import Cart from "./pages/user/Cart.jsx";
import Login from "./pages/user/Login.jsx";
import Register from "./pages/user/Register.jsx";
import Wishlist from "./pages/user/Wishlist.jsx";

// Route-level code splitting for heavy account/admin pages
const Profile = lazy(() => import("./pages/user/Profile.jsx"));
const Checkout = lazy(() => import("./pages/user/Checkout.jsx"));
const MyOrders = lazy(() => import("./pages/user/MyOrders.jsx"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard.jsx"));
const ManageProducts = lazy(() => import("./pages/admin/ManageProducts.jsx"));
const ManageOrders = lazy(() => import("./pages/admin/ManageOrders.jsx"));

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center bg-ivory text-espresso">
      <div className="flex items-center gap-2.5 text-sm font-medium text-taupe">
        <Loader2 className="size-5 animate-spin text-gold-dark" />
        Loading...
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-20 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
        Error 404
      </p>
      <h1 className="mt-2 font-serif text-5xl font-semibold text-espresso">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-taupe">
        The page you are looking for may have moved or no longer exists.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="rounded-full bg-espresso px-6 py-2.5 text-sm font-semibold text-ivory transition hover:bg-espresso/90"
        >
          Back to Home
        </Link>
        <Link
          to="/collections"
          className="rounded-full border border-champagne bg-white px-6 py-2.5 text-sm font-medium text-espresso transition hover:border-gold-dark hover:text-gold-dark"
        >
          Explore Collections
        </Link>
      </div>
    </section>
  );
}

function RouteErrorBoundary({ children }) {
  const location = useLocation();
  return (
    <ErrorBoundary variant="section" resetKeys={[location.pathname]}>
      {children}
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <WishlistProvider>
          <ErrorBoundary variant="page">
            <BrowserRouter>
              <div className="app-shell">
                <Navbar />
                <main>
                  <RouteErrorBoundary>
                    <Suspense fallback={<PageLoader />}>
                      <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/collections" element={<Collections />} />
                        <Route path="/products/:id" element={<ProductDetails />} />
                        <Route path="/about" element={<About />} />
                        <Route path="/contact" element={<Contact />} />
                        <Route path="/legal" element={<Legal />} />
                        <Route path="/terms" element={<Legal defaultTab="terms" />} />
                        <Route path="/privacy" element={<Legal defaultTab="privacy" />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/cart" element={<Cart />} />
                        <Route path="/wishlist" element={<Wishlist />} />

                        <Route element={<ProtectedRoute />}>
                          <Route path="/profile" element={<Profile />} />
                          <Route path="/checkout" element={<Checkout />} />
                          <Route path="/orders" element={<MyOrders />} />
                        </Route>

                        <Route element={<ProtectedRoute adminOnly />}>
                          <Route path="/admin" element={<AdminDashboard />} />
                          <Route path="/admin/products" element={<ManageProducts />} />
                          <Route path="/admin/orders" element={<ManageOrders />} />
                        </Route>

                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </Suspense>
                  </RouteErrorBoundary>
                </main>
                <Footer />
              </div>
            </BrowserRouter>
          </ErrorBoundary>
        </WishlistProvider>
      </CartProvider>
    </AuthProvider>
  );
}