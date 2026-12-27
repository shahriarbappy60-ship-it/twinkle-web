import type { Metadata } from "next";
import { CustomerInvoiceClient } from "@/components/order/CustomerInvoiceClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Invoice",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function CustomerInvoicePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <CustomerInvoiceClient token={token} />;
}
