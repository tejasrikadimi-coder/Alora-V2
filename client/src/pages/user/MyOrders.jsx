import OrderTracker6Step from "../../components/order/OrderTracker6Step.jsx";

export default function MyOrders() {
  return <section className="mx-auto max-w-4xl space-y-6 px-6 py-12"><h1 className="text-3xl font-semibold">My orders</h1><p>Your orders will appear here after checkout is enabled.</p><OrderTracker6Step /></section>;
}