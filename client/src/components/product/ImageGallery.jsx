export default function ImageGallery({ images = [], name = "Product" }) {
  if (!images.length) return <div className="aspect-square rounded-xl bg-stone-100" aria-label="No product images" />;
  return (
    <div className="grid grid-cols-2 gap-3">
      {images.map((image, index) => <img className="aspect-square w-full rounded-xl object-cover" key={image} src={image} alt={`${name} ${index + 1}`} />)}
    </div>
  );
}