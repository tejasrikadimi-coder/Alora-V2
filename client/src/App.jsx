import { BrowserRouter, Route, Routes } from "react-router-dom";
import Footer from "./components/common/Footer.jsx";
import Navbar from "./components/common/Navbar.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { WishlistProvider } from "./context/WishlistContext.jsx";
import ErrorBoundary from "./components/common/ErrorBoundary.jsx";
import ProtectedRoute from "./components/common/ProtectedRoute.jsx";
import About from "./pages/storefront/About.jsx";
import Collections from "./pages/storefront/Collections.jsx";
import Contact from "./pages/storefront/Contact.jsx";
import Home from "./pages/storefront/Home.jsx";
import Legal from "./pages/storefront/Legal.jsx";
import ProductDetails from "./pages/storefront/ProductDetails.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import ManageOrders from "./pages/admin/ManageOrders.jsx";
import ManageProducts from "./pages/admin/ManageProducts.jsx";
import Cart from "./pages/user/Cart.jsx";
import Checkout from "./pages/user/Checkout.jsx";
import Login from "./pages/user/Login.jsx";
import MyOrders from "./pages/user/MyOrders.jsx";
import Profile from "./pages/user/Profile.jsx";
import Register from "./pages/user/Register.jsx";
import Wishlist from "./pages/user/Wishlist.jsx";

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <WishlistProvider>
          <ErrorBoundary>
            <BrowserRouter>
              <div className="app-shell">
                <Navbar />
                <main>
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
                  </Routes>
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