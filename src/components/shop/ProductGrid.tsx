import type { CatalogProduct } from "@/lib/catalog-utils";
import { ProductCard } from "./ProductCard";

export function ProductGrid({ products }: { products: CatalogProduct[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3.5 gap-y-7 md:gap-x-5 md:gap-y-9">
      {products.map((p, idx) => (
        <ProductCard key={p.id} product={p} eager={idx < 8} />
      ))}
    </div>
  );
}
