import { Suspense } from "react";
import OwnerApp from "@/app/components/owner/owner-app";

// useSearchParams (inside OwnerApp) needs a Suspense boundary, same as /b.
export default function OwnerPage() {
  return <Suspense fallback={<main className="rv-main"><p>Loading your project…</p></main>}>
    <OwnerApp />
  </Suspense>;
}
