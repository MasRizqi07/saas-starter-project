import Link from "next/link";
import { BRAND } from "@/config/brand";
import { PublicNavbar } from "@/components/marketing/public-navbar";

export const metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicNavbar />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 sm:px-6">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
          Legal Template Notice
        </p>
        <h1 className="page-title mt-2 font-semibold">Privacy Policy</h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Baseline privacy disclosure for {BRAND.name}. Customize with your legal entity details and
          jurisdiction requirements prior to public launch.
        </p>

        <div className="mt-8 space-y-6 border-t border-[var(--border-hairline)] pt-8 text-sm leading-relaxed text-[var(--text-primary)]">
          <section>
            <h2 className="text-base font-semibold">1. Data collected</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              We store account authentication identifiers via Supabase Auth, workspace membership
              records, client and project operational entries, and Stripe customer/subscription
              references needed to operate the service.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold">2. Tenant isolation</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              Operational records are scoped by workspace membership and protected by server-side
              authorization checks and PostgreSQL Row-Level Security policies.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold">3. Contact</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              For privacy or data-deletion inquiries, contact {BRAND.supportEmail}.
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-[var(--border-hairline)] pt-6 text-sm">
          <Link href="/" className="font-medium text-[var(--accent-primary)] hover:underline">
            Return to {BRAND.name} home
          </Link>
        </div>
      </main>
    </div>
  );
}
