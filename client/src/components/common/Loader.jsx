export default function Loader({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800" />
      <span>{label}</span>
    </div>
  );
}
