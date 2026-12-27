import test from "node:test";
import assert from "node:assert/strict";
import { loadTsModule } from "./helpers/load-ts.mjs";

const catalogUtils = loadTsModule("src/lib/catalog-utils.ts");
const content = loadTsModule("src/data/content.ts");

test("getProductCareText returns category-appropriate care instead of wash copy on non-apparel", () => {
  const clothing = catalogUtils.getProductCareText("Clothing", "100% cotton");
  assert.match(clothing, /100% cotton\./);
  assert.match(clothing, /wash/i);

  const toys = catalogUtils.getProductCareText("Toys", "Natural beechwood");
  assert.match(toys, /Natural beechwood\./);
  assert.match(toys, /damp cloth/i);
  assert.doesNotMatch(toys, /dry in shade/i);

  const travel = catalogUtils.getProductCareText("Travel", "Aluminium frame");
  assert.match(travel, /straps|buckles/i);
  assert.doesNotMatch(travel, /dry in shade/i);

  const diapering = catalogUtils.getProductCareText("Diapering", "Soft non-woven");
  assert.match(diapering, /weight range/i);
  assert.doesNotMatch(diapering, /dry in shade/i);

  const bath = catalogUtils.getProductCareText("Bath", "BPA-free tub");
  assert.match(bath, /never leave a child alone/i);

  const nursery = catalogUtils.getProductCareText("Nursery", "Organic muslin");
  assert.match(nursery, /sleep space/i);
});

test("getDiscountPercent computes valid percentage and rejects invalid compareAtPrice", () => {
  assert.equal(catalogUtils.getDiscountPercent(800, 1000), 20);
  assert.equal(catalogUtils.getDiscountPercent(750, 1000), 25);
  assert.equal(catalogUtils.getDiscountPercent(1000, 1000), null);
  assert.equal(catalogUtils.getDiscountPercent(1000, 800), null);
  assert.equal(catalogUtils.getDiscountPercent(1000, null), null);
  assert.equal(catalogUtils.getDiscountPercent(1000, undefined), null);
  assert.equal(catalogUtils.getDiscountPercent(0, 500), null);
});

test("computeChecklistSummary excludes sold-out and unavailable items from subtotal and count", () => {
  const catalog = [
    {
      id: 1,
      slug: "bodysuit",
      name: "Bodysuit",
      category: "Clothing",
      price: 890,
      minAge: 0,
      maxAge: 2,
      material: "Cotton",
      sizes: [],
      description: "",
      image: "/products/p1.jpg",
      stock: 5,
    },
    {
      id: 2,
      slug: "cap",
      name: "Cap",
      category: "Clothing",
      price: 320,
      minAge: 0,
      maxAge: 1,
      material: "Cotton",
      sizes: [],
      description: "",
      image: "/products/p2.jpg",
      stock: 0, // Sold out!
    },
    {
      id: 5,
      slug: "diapers",
      name: "Diapers",
      category: "Diapering",
      price: 780,
      minAge: 0,
      maxAge: 0,
      material: "Soft",
      sizes: ["NB"],
      description: "",
      image: "/products/p5.jpg",
      stock: 4,
      variants: [{ id: 10, size: "NB", stock: 4 }],
    },
  ];

  const summary = catalogUtils.computeChecklistSummary(catalog, [1, 2, 5, 999]);
  assert.deepEqual(summary.buyableIds, [1, 5]);
  assert.equal(summary.buyableCount, 2);
  assert.equal(summary.soldOutCount, 1);
  assert.equal(summary.unavailableCount, 1);
  assert.equal(summary.subtotal, 1670); // 890 + 780 only, excludes 320 sold-out cap!
});

test("getFaqItems uses dynamic store delivery fees", () => {
  const items = content.getFaqItems({
    free_delivery_min: 4500,
    delivery_fee_in: 80,
    delivery_fee_out: 150,
  });
  const deliveryFaq = items.find(([q]) => q === "When is delivery free?");
  assert.ok(deliveryFaq);
  assert.match(deliveryFaq[1], /৳4,500/);
  assert.match(deliveryFaq[1], /৳80 inside Dhaka/);
  assert.match(deliveryFaq[1], /৳150 outside/);
});
