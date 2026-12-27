"use client";

import { usePathname } from "next/navigation";
import ScrollReset from "@/components/ScrollReset";
import ClientNav from "@/components/ClientNav";

export default function ClientShell({ slug, businessName, customer, children, mainClassName }) {
  const pathname = usePathname();

  return (
    <div className="app-shell min-h-screen w-full max-w-full overflow-x-hidden">
      <ScrollReset />
      <ClientNav
        slug={slug}
        businessName={businessName}
        customerName={customer.name}
        customerPhone={customer.phone}
        isPremium={customer.is_premium}
        current={pathname}
      />
      <main
        className={`page-main page-main--client mx-auto w-full min-w-0 overflow-x-hidden ${mainClassName || ""}`}
      >
        {children}
      </main>
    </div>
  );
}
