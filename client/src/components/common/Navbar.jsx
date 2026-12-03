import { Link } from "react-router-dom";

export default function Navbar() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link className="text-xl font-semibold tracking-wide" to="/">Alora</Link>
        <div className="flex gap-5 text-sm">
          <Link to="/collections">Collections</Link>
          <Link to="/about">Our story</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/cart">Cart</Link>
        </div>
      </nav>
    </header>
  );
}
