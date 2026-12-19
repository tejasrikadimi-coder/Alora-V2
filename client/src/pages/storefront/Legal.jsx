import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, FileText, Mail, Shield } from "lucide-react";

const LAST_UPDATED = "December 2026";

const TERMS_SECTIONS = [
  {
    title: "1. About These Terms",
    body: [
      "These Terms of Service govern your use of the Alora Handmade Jewelry storefront and all orders placed through it. By browsing or purchasing from this site, you agree to these terms.",
    ],
  },
  {
    title: "2. Handcrafted Products & Natural Variations",
    body: [
      "Each Alora piece is finished in small batches. Minor variations in stone shade, enamel finish, hammered texture, or pearl placement are natural characteristics of handmade jewelry rather than defects.",
      "Product photography is captured to represent colours accurately, though screen brightness and display settings may cause slight visual differences.",
    ],
  },
  {
    title: "3. Pricing & Payments (INR)",
    body: [
      "All product prices are listed in Indian Rupees (INR). Shipping fees, applicable taxes, and final order totals are displayed at checkout before you confirm your order.",
      "Prepaid orders are processed via Razorpay. Cash on Delivery (COD) may be offered for eligible orders and is collected in full upon delivery. Alora does not store your full debit/credit card numbers or UPI PINs.",
    ],
  },
  {
    title: "4. Order Processing & 6-Stage Delivery",
    body: [
      "Orders typically progress through six stages: Placed, Confirmed, Crafting, Shipped, Out for Delivery, and Delivered. Automated email updates are sent as your order moves through these stages.",
      "Dispatch timelines depend on stock availability and crafting requirements. Any estimated delivery dates shared at checkout or by email are approximate and may shift due to courier or regional delays.",
    ],
  },
  {
    title: "5. Cancellations, Refunds & Custom Commissions",
    body: [
      "Standard orders may be cancelled prior to shipment subject to the cancellation controls available in your order history or by contacting support. For cancelled prepaid orders, refunds are initiated manually back to the original payment method following gateway verification.",
      "Custom or bespoke jewelry commissions agreed through our studio inquiry process may not be cancellable once materials are sourced or crafting has begun. Specific return, exchange, and damaged-on-arrival timelines should be confirmed before dispatch.",
    ],
  },
  {
    title: "6. User Accounts & Conduct",
    body: [
      "You are responsible for keeping your login credentials confidential and ensuring shipping addresses and phone numbers are accurate. We reserve the right to cancel suspicious, fraudulent, or pricing-error orders and notify you promptly.",
    ],
  },
  {
    title: "7. Intellectual Property & Liability",
    body: [
      "All brand names, product copy, designs, logos, and original photography belong to Alora Handmade Jewelry or their respective licensors. To the extent permitted by applicable law, liability for any order claim is limited to the value of the affected order.",
    ],
  },
  {
    title: "8. Governing Law",
    body: [
      "These terms are governed by the laws of India, with disputes subject to the competent courts in [City, State — update before launch].",
    ],
  },
];

const PRIVACY_SECTIONS = [
  {
    title: "1. Information We Collect",
    body: [
      "Account & Order Data: Name, email address, phone number, shipping address, order history, wishlist items, and product reviews you choose to submit.",
      "Custom Inquiry Data: Details entered into our Contact & Custom Jewelry form—including jewelry preferences, budget, occasion, descriptions, and any optional reference photo you upload.",
      "Payment Records: Payment status, method (Razorpay or COD), and transaction/reference identifiers returned by our payment gateway. Full card details and UPI credentials are handled directly by Razorpay.",
    ],
  },
  {
    title: "2. How We Use Your Information",
    body: [
      "To create, fulfil, craft, ship, and track your orders across our 6-stage delivery workflow.",
      "To send transactional emails—such as order confirmations, crafting/shipping updates, and cancellation notices—via our email delivery provider (Brevo).",
      "To respond to custom jewelry requests, customer support messages, and statutory invoicing or fraud-prevention requirements.",
    ],
  },
  {
    title: "3. Third-Party Service Providers",
    body: [
      "We share only the data needed to run core storefront services: Razorpay for payment processing, Brevo for transactional email delivery, Cloudinary for hosting product and optional inquiry reference images, and courier partners for shipping.",
      "We do not sell your personal information to third-party advertisers.",
    ],
  },
  {
    title: "4. Cookies & Browser Storage",
    body: [
      "This storefront uses cookies and browser local storage (such as your session authentication token and user profile cache) to keep you signed in and maintain your shopping cart and wishlist experience.",
    ],
  },
  {
    title: "5. Data Retention & Security",
    body: [
      "We apply reasonable technical and access-control safeguards (such as encrypted HTTPS transport, password hashing, and role-based admin controls). Order and payment records are retained as needed for customer support, warranty, accounting, and legal compliance.",
    ],
  },
  {
    title: "6. Your Choices & Grievance Contact",
    body: [
      "You can request correction or deletion of your account information (subject to statutory record-keeping rules) by contacting us at the address below.",
      "Grievance Officer: [Name — update before launch] | Email: [privacy@your-alora-domain.com] | Address: [Full Business Address, City, State, PIN, India].",
    ],
  },
];

export default function Legal({ defaultTab = "terms" }) {
  const location = useLocation();
  const navigate = useNavigate();

  const resolvedTab = (() => {
    if (location.pathname === "/privacy") return "privacy";
    if (location.pathname === "/terms") return "terms";
    if (location.hash === "#privacy") return "privacy";
    if (location.hash === "#terms") return "terms";
    const params = new URLSearchParams(location.search);
    if (params.get("tab") === "privacy") return "privacy";
    if (params.get("tab") === "terms") return "terms";
    return defaultTab;
  })();

  const sections = resolvedTab === "privacy" ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  const switchTab = (tab) => {
    navigate(tab === "privacy" ? "/privacy" : "/terms", { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="bg-ivory text-espresso">
      {/* Header */}
      <section className="border-b border-champagne bg-espresso px-6 py-16 text-ivory">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
            Policies &amp; Disclosures
          </p>
          <h1 className="mt-3 font-serif text-5xl font-semibold leading-tight">
            {resolvedTab === "privacy" ? "Privacy Policy" : "Terms of Service"}
          </h1>
          <p className="mt-3 text-sm text-ivory/75">Last updated: {LAST_UPDATED}</p>

          <div className="mt-7 inline-flex rounded-full border border-ivory/20 bg-ivory/10 p-1">
            <button
              type="button"
              onClick={() => switchTab("terms")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${
                resolvedTab === "terms"
                  ? "bg-gold text-espresso"
                  : "text-ivory/80 hover:text-ivory"
              }`}
            >
              <FileText className="h-4 w-4" />
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => switchTab("privacy")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition ${
                resolvedTab === "privacy"
                  ? "bg-gold text-espresso"
                  : "text-ivory/80 hover:text-ivory"
              }`}
            >
              <Shield className="h-4 w-4" />
              Privacy Policy
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 py-12">
        {/* Draft Review Notice */}
        <div className="mb-8 flex items-start gap-3 rounded-2xl border border-gold/40 bg-cream/70 px-5 py-4 text-xs leading-relaxed text-espresso/85">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
          <p>
            Starter storefront template for development. Replace the bracketed placeholders (legal
            entity, business address, Grievance Officer, email, and jurisdiction) and review with a
            qualified advisor before publishing live.
          </p>
        </div>

        <article className="space-y-8 rounded-3xl border border-champagne bg-white p-7 shadow-xs sm:p-10">
          {sections.map((section) => (
            <div key={section.title} className="space-y-3 border-b border-champagne/70 pb-7 last:border-b-0 last:pb-0">
              <h2 className="font-serif text-2xl font-semibold text-espresso sm:text-3xl">
                {section.title}
              </h2>
              {section.body.map((paragraph, idx) => (
                <p key={idx} className="text-sm leading-relaxed text-taupe sm:text-base">
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
        </article>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-champagne bg-cream/60 px-6 py-5 text-sm">
          <div className="flex items-center gap-3 text-espresso/85">
            <Mail className="h-4 w-4 text-gold-dark" />
            <span>Questions about these policies or an active order?</span>
          </div>
          <Link
            to="/contact#general"
            className="font-semibold text-gold-dark underline-offset-4 hover:underline"
          >
            Contact our team
          </Link>
        </div>
      </section>
    </div>
  );
}