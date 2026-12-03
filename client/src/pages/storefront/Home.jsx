import { Link } from "react-router-dom";

export default function Home() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <p className="mb-3 text-sm uppercase tracking-[0.2em] text-stone-600">Made to be treasured</p>
      <h1 className="max-w-2xl text-5xl font-semibold leading-tight">Handmade jewelry for your everyday story.</h1>
      <Link className="mt-8 inline-block rounded-full bg-stone-900 px-6 py-3 text-white" to="/collections">Explore collections</Link>
    </section>
  );
}
