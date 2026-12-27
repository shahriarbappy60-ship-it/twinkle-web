import type { Metadata } from "next";
import { OrderConfirmationClient } from "@/components/order/OrderConfirmationClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <OrderConfirmationClient token={token} />;
}
