export default function AddressModal({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-black/40 p-4" role="presentation" onClick={onClose}>
      <section className="w-full max-w-lg rounded-xl bg-white p-6" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <button className="float-right" type="button" onClick={onClose} aria-label="Close">Close</button>
        {children}
      </section>
    </div>
  );
}
