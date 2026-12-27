import { notFound, permanentRedirect } from "next/navigation";

export default async function ProductViewRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const { slug } = await searchParams;
  const clean = slug?.trim();
  if (!clean) {
    notFound();
  }
  permanentRedirect(`/product/${encodeURIComponent(clean)}`);
}
