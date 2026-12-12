import { Link } from "react-router-dom";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-champagne bg-espresso text-ivory">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link to="/" className="font-serif text-3xl font-semibold tracking-widest text-gold">
            ALORA
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-ivory/75">
            Handmade jewelry, thoughtfully crafted for everyday warmth, festive rituals, and
            keepsake moments.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
            <li><Link className="transition hover:text-gold" to="/collections">All Collections</Link></li>
            <li><Link className="transition hover:text-gold" to="/collections?category=Necklaces">Necklaces</Link></li>
            <li><Link className="transition hover:text-gold" to="/collections?category=Earrings">Earrings</Link></li>
            <li><Link className="transition hover:text-gold" to="/collections?category=Rings">Rings</Link></li>
            <li><Link className="transition hover:text-gold" to="/collections?category=Bracelets">Bracelets</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Brand</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
            <li><Link className="transition hover:text-gold" to="/about">Our Story</Link></li>
            <li><Link className="transition hover:text-gold" to="/contact#inquiry">Custom Jewelry</Link></li>
            <li><Link className="transition hover:text-gold" to="/contact">Contact Us</Link></li>
            <li><Link className="transition hover:text-gold" to="/orders">Track Orders</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Policies</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ivory/80">
            <li><Link className="transition hover:text-gold" to="/terms">Terms of Service</Link></li>
            <li><Link className="transition hover:text-gold" to="/privacy">Privacy Policy</Link></li>
            <li><Link className="transition hover:text-gold" to="/legal">Store Policies</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ivory/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-5 text-xs text-ivory/60">
          <span>&copy; {year} Alora Handmade Jewelry. All rights reserved.</span>
          <span>Secure Razorpay &amp; Cash on Delivery &middot; Tracked across India</span>
        </div>
      </div>
    </footer>
  );
}