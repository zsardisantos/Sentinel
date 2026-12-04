import Link from "next/link";
import ProviderChecks from "@/app/components/review/provider-checks";

// Sentinel's own reviewers vet providers once, before they can be hired.
// Stage evidence is reviewed by the owner on /owner, not here.
export default function ReviewApp() {
  return <main className="app app-wide">
    <p className="eyebrow">Sentinel team · fictional data</p>
    <h1 className="page-title">Provider vetting</h1>
    <p className="muted">Sentinel checks each builder or property manager before owners can hire them. Stage evidence is reviewed by the owner on <Link className="link" href="/owner">/owner</Link>.</p>
    <ProviderChecks />
  </main>;
}
