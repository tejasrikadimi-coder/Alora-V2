import ProductCard from "../../components/product/ProductCard.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";

export default function Wishlist() {
  const { items } = useWishlist();
  return <section className="mx-auto max-w-6xl space-y-6 px-6 py-12"><h1 className="text-3xl font-semibold">Wishlist</h1>{items.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <ProductCard key={item.id} product={item} />)}</div> : <p>Your wishlist is empty.</p>}</section>;
}