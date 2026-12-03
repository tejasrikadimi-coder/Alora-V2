const steps = ["Placed", "Confirmed", "Crafting", "Shipped", "Out for delivery", "Delivered"];

export default function OrderTracker6Step({ currentStep = 0 }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {steps.map((step, index) => (
        <li className={index <= currentStep ? "font-semibold text-stone-900" : "text-stone-500"} key={step}>
          <span aria-hidden="true">{index < currentStep ? "✓" : `${index + 1}.`}</span> {step}
        </li>
      ))}
    </ol>
  );
}
