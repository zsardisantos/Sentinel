"use client";

import { usePathname } from "next/navigation";
import { appRoutes } from "@/app/components/header";

// App screens carry their own "example" label, so the marketing footer stays on the other pages.
export default function Footer() {
  const pathname = usePathname();
  if (appRoutes.some((route) => pathname.startsWith(route))) return null;
  return <footer className="site-footer"><span>sentinel.</span><p>Concept prototype · Fictional examples · No real requests or payments</p><span>Cape Verde, closer.</span></footer>;
}
