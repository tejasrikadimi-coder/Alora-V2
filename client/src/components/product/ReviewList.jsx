export default function ReviewList({ reviews = [] }) {
  if (!reviews.length) return <p className="text-stone-600">No reviews yet.</p>;
  return (
    <ul className="space-y-4">
      {reviews.map((review) => <li className="border-b border-stone-200 pb-4" key={review.id}><strong>{review.author}</strong><p>{review.comment}</p></li>)}
    </ul>
  );
}