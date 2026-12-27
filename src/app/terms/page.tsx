import Link from "next/link";
import { BRAND } from "@/config/brand";
import { PublicNavbar } from "@/components/marketing/public-navbar";

export const metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicNavbar />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 sm:px-6">
        <p className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--accent-primary)]">
          Legal Template Notice
        </p>
        <h1 className="page-title mt-2 font-semibold">Terms of Service</h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Standard baseline terms for {BRAND.name}. Replace with legal-counsel-reviewed terms
          before accepting paid production customers.
        </p>

        <div className="mt-8 space-y-6 border-t border-[var(--border-hairline)] pt-8 text-sm leading-relaxed text-[var(--text-primary)]">
          <section>
            <h2 className="text-base font-semibold">1. Workspace accounts and roles</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              Workspace owners are responsible for managing member permissions, safeguarding
              credentials, and ensuring authorized access to client and project records stored in
              their workspace.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold">2. Subscriptions and plan quotas</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              Workspace capacity limits for active projects and member seats correspond to the
              active subscription tier. Paid upgrades and cancellations are processed through Stripe.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold">3. Data ownership and export</h2>
            <p className="mt-2 text-[var(--text-secondary)]">
              Customers retain ownership of all client, project, task, and event records entered
              into {BRAND.name} and may export project records in CSV format at any time.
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
