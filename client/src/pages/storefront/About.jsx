import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Gem,
  Heart,
  Package,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const STORY_IMAGE =
  "https://images.unsplash.com/photo-1630019852942-f89202989a59?w=1000";

const PROCESS_STEPS = [
  {
    step: "01",
    title: "Design & Curation",
    text: "Every silhouette starts with balanced proportions, wearable weight, and timeless motifs suited for Indian occasions and modern wardrobes.",
  },
  {
    step: "02",
    title: "Handcrafted Assembly",
    text: "Pieces are hand-set with Kundan stones, freshwater pearls, enamel accents, or hammered sterling silver textures in small studio batches.",
  },
  {
    step: "03",
    title: "Finish & Quality Check",
    text: "Clasps, posts, plating tones, and stone settings are checked individually before a piece is approved for dispatch.",
  },
  {
    step: "04",
    title: "Gift Packing & Tracking",
    text: "Orders ship in protective keepsake packaging with live 6-stage updates from confirmation to delivery.",
  },
];

const MATERIALS = [
  {
    icon: Gem,
    title: "Kundan & Pearl Drops",
    text: "Classic hand-set stone arrangements paired with soft pearl accents and adjustable silk doris for comfortable all-day wear.",
  },
  {
    icon: Award,
    title: "Gold-Plated Brass & Filigree",
    text: "Lightweight antique and 22k gold-plated brass motifs crafted for festive styling without unnecessary heaviness.",
  },
  {
    icon: ShieldCheck,
    title: "925 Sterling Silver",
    text: "Hallmark-grade hammered and bezel-set silver pieces built for subtle daily elegance and natural gemstones.",
  },
];

const CARE_TIPS = [
  "Apply perfumes, lotions, and hairsprays before putting on your jewelry.",
  "Wipe gently with a soft dry cotton cloth after each wear.",
  "Store each piece separately inside an airtight pouch away from moisture and direct sunlight.",
  "Keep away from water, swimming pools, and harsh household cleaners to preserve plating and pearl lustre.",
];

export default function About() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="bg-ivory text-espresso">
      {/* Header Banner */}
      <section className="border-b border-champagne bg-espresso px-6 py-16 text-ivory md:py-24">
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            <Sparkles className="h-3.5 w-3.5" />
            Our Story
          </p>
          <h1 className="mt-4 font-serif text-5xl font-semibold leading-tight sm:text-6xl">
            Jewelry shaped with patience, worn with meaning.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ivory/80">
            Alora Handmade Jewelry brings together classic Indian artistry and thoughtful everyday
            wearability—without mass-production shortcuts.
          </p>
        </div>
      </section>

      {/* Narrative Section */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:py-20">
        <div className="overflow-hidden rounded-3xl border border-champagne bg-cream shadow-xs">
          {!imgFailed ? (
            <img
              src={STORY_IMAGE}
              alt="Handcrafted Chandbali Meenakari earrings"
              onError={() => setImgFailed(true)}
              className="aspect-[4/5] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[4/5] w-full items-center justify-center bg-gradient-to-br from-cream to-champagne text-gold-dark">
              <Gem className="h-14 w-14" />
            </div>
          )}
        </div>

        <div className="space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
            Why Alora
          </p>
          <h2 className="font-serif text-4xl font-semibold leading-tight text-espresso">
            Small batches, closer attention to every clasp and curve.
          </h2>
          <p className="text-sm leading-relaxed text-taupe sm:text-base">
            Most festive jewelry forces a choice between heavy, hard-to-wear heirloom pieces and
            mass-produced accessories that fade after one season. Alora was created to bridge that
            space—offering small-batch, handcrafted designs finished with care and fair,
            transparent pricing in INR.
          </p>
          <p className="text-sm leading-relaxed text-taupe sm:text-base">
            Whether you are choosing a layered temple haram for a family wedding, lightweight
            filigree jhumkas for a celebration, or requesting a custom-matched piece for a loved
            one, every order moves through a clear studio workflow you can track from placement to
            doorstep delivery.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-3">
            <div className="rounded-2xl border border-champagne bg-white p-4">
              <Heart className="h-5 w-5 text-gold-dark" />
              <p className="mt-2 font-serif text-xl font-semibold text-espresso">Made to Keep</p>
              <p className="mt-1 text-xs text-taupe">Thoughtful finishes built for repeat wear.</p>
            </div>
            <div className="rounded-2xl border border-champagne bg-white p-4">
              <Package className="h-5 w-5 text-gold-dark" />
              <p className="mt-2 font-serif text-xl font-semibold text-espresso">6-Stage Tracking</p>
              <p className="mt-1 text-xs text-taupe">Clear updates at every crafting milestone.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Crafting Process */}
      <section className="border-y border-champagne bg-cream/60 px-6 py-16 md:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
              Studio Workflow
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold text-espresso">
              How Every Piece Reaches You
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((item) => (
              <div key={item.step} className="rounded-2xl border border-champagne bg-white p-6">
                <span className="font-serif text-3xl font-semibold text-gold">{item.step}</span>
                <h3 className="mt-3 font-serif text-2xl font-semibold text-espresso">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-taupe">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Materials & Care */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <div className="grid gap-12 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
              Materials
            </p>
            <h2 className="mt-2 font-serif text-4xl font-semibold text-espresso">
              Crafted With Considered Finishes
            </h2>
            <div className="mt-7 space-y-4">
              {MATERIALS.map((mat) => {
                const Icon = mat.icon;
                return (
                  <div
                    key={mat.title}
                    className="flex gap-4 rounded-2xl border border-champagne bg-white p-5"
                  >
                    <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-gold-dark">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-espresso">
                        {mat.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-taupe">{mat.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-champagne bg-cream p-7 lg:col-span-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
                Jewelry Care
              </p>
              <h3 className="mt-2 font-serif text-3xl font-semibold text-espresso">
                Keeping the Glow Lasting
              </h3>
              <ul className="mt-6 space-y-3.5 text-sm leading-relaxed text-espresso/85">
                {CARE_TIPS.map((tip) => (
                  <li key={tip} className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-dark" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 rounded-2xl border border-champagne bg-white p-4 text-xs leading-relaxed text-taupe">
              Because each piece is finished by hand, minor variations in stone tone, enamel
              texture, or bead placement are natural marks of artisan work.
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-8">
        <div className="flex flex-col items-center rounded-3xl border border-champagne bg-white px-6 py-14 text-center">
          <h2 className="font-serif text-4xl font-semibold text-espresso">
            Find your piece—or imagine one with us.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-taupe">
            Browse our ready-to-ship collection or send us details for a custom bridal, festive,
            or gifting commission.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/collections"
              className="inline-flex items-center gap-2 rounded-full bg-espresso px-7 py-3 text-sm font-medium text-ivory transition hover:bg-espresso/90"
            >
              Browse Collections
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact#inquiry"
              className="inline-flex items-center gap-2 rounded-full border border-espresso/25 px-7 py-3 text-sm font-medium text-espresso transition hover:border-gold-dark hover:text-gold-dark"
            >
              Request Custom Jewelry
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}