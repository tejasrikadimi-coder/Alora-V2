import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getProduct } from "../../api/productApi.js";
import ImageGallery from "../../components/product/ImageGallery.jsx";
import ReviewList from "../../components/product/ReviewList.jsx";
import { formatCurrency } from "../../utils/currency.js";

export default function ProductDetails() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getProduct(id).then(({ data }) => setProduct(data.product ?? data)).catch(() => setError("Product details are not available."));
  }, [id]);
  if (error) return <p className="mx-auto max-w-6xl px-6 py-12">{error}</p>;
  if (!product) return <p className="mx-auto max-w-6xl px-6 py-12">Loading product...</p>;
  return (
    <section className="mx-auto grid max-w-6xl gap-8 px-6 py-12 md:grid-cols-2">
      <ImageGallery images={product.images ?? [product.imageUrl].filter(Boolean)} name={product.name} />
      <div><h1 className="text-3xl font-semibold">{product.name}</h1><p className="my-4">{formatCurrency(product.price ?? 0)}</p><p>{product.description}</p><ReviewList reviews={product.reviews ?? []} /></div>
    </section>
  );
}
