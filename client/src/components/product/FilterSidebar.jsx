export default function FilterSidebar({ categories = [], selectedCategory = "", onChange = () => {} }) {
  return (
    <label className="grid gap-2 text-sm">
      Category
      <select className="rounded border border-stone-300 bg-white p-2" value={selectedCategory} onChange={(event) => onChange(event.target.value)}>
        <option value="">All categories</option>
        {categories.map((category) => <option key={category} value={category}>{category}</option>)}
      </select>
    </label>
  );
}
