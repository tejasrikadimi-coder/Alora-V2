import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-6 py-8 text-sm text-stone-600">
        <span>Handmade with care. Worn with meaning.</span>
        <div className="flex gap-4">
          <Link to="/contact">Contact</Link>
          <Link to="/legal">Policies</Link>
        </div>
      </div>
    </footer>
  );
}
