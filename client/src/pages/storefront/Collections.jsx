import { useEffect, useState } from "react";
import { getProducts } from "../../api/productApi.js";
import FilterSidebar from "../../components/product/FilterSidebar.jsx";
import ProductCard from "../../components/product/ProductCard.jsx";

export default function Collections() {
  const [category, setCategory] = useState("");
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    getProducts(category ? { category } : undefined)
      .then(({ data }) => setProducts(data.products ?? data))
      .catch(() => setError("Products are not available yet. Please try again later."));
  }, [category]);
  return (
    <section className="mx-auto max-w-6xl space-y-6 px-6 py-12">
      <h1 className="text-3xl font-semibold">Collections</h1>
      <FilterSidebar categories={[]} selectedCategory={category} onChange={setCategory} />
      {error && <p role="status">{error}</p>}
      {!error && products.length === 0 && <p className="text-stone-600">No products to show yet.</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
    </section>
  );
}
