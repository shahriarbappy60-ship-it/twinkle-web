import test from "node:test";
import assert from "node:assert/strict";
import { loadTsModule } from "./helpers/load-ts.mjs";

const cmsVal = loadTsModule("src/lib/cms-validation.ts");
const val = loadTsModule("src/lib/validation.ts");

test("productInputSchema accepts omitted compareAtPrice and resolves to null", () => {
  const res = cmsVal.productInputSchema.safeParse({
    name: "Test Romper",
    category: "Clothing",
    price: "650",
    stock: "10",
    minAge: 0,
    maxAge: 2,
    image: "/products/p16.svg",
  });
  assert.equal(res.success, true);
  assert.equal(res.data.compareAtPrice, null);
  assert.equal(res.data.active, true);
  assert.equal(res.data.featured, false);
});

test("productInputSchema handles empty string, null, numeric, and invalid compareAtPrice", () => {
  const base = {
    name: "Test Romper",
    category: "Clothing",
    price: 650,
    stock: 10,
    minAge: 0,
    maxAge: 2,
    image: "/products/p16.svg",
  };
  const empty = cmsVal.productInputSchema.safeParse({ ...base, compareAtPrice: "" });
  const nul = cmsVal.productInputSchema.safeParse({ ...base, compareAtPrice: null });
  const num = cmsVal.productInputSchema.safeParse({ ...base, compareAtPrice: "1200" });
  const zero = cmsVal.productInputSchema.safeParse({ ...base, compareAtPrice: 0 });

  assert.equal(empty.success, true);
  assert.equal(empty.data.compareAtPrice, null);
  assert.equal(nul.success, true);
  assert.equal(nul.data.compareAtPrice, null);
  assert.equal(num.success, true);
  assert.equal(num.data.compareAtPrice, 1200);
  assert.equal(zero.success, false);
});

test("productPatchSchema stock-only PATCH leaves all other fields undefined", () => {
  const res = cmsVal.productPatchSchema.safeParse({ stock: 12 });
  assert.equal(res.success, true);
  assert.deepEqual(res.data, { stock: 12 });
});

test("productPatchSchema compareAtPrice handles omitted vs null vs '' vs number", () => {
  const omitted = cmsVal.productPatchSchema.safeParse({ price: 900 });
  const empty = cmsVal.productPatchSchema.safeParse({ price: 900, compareAtPrice: "" });
  const nul = cmsVal.productPatchSchema.safeParse({ price: 900, compareAtPrice: null });
  const num = cmsVal.productPatchSchema.safeParse({ price: 900, compareAtPrice: "1200" });

  assert.equal(omitted.success, true);
  assert.equal("compareAtPrice" in omitted.data, false);
  assert.equal(empty.success, true);
  assert.equal(empty.data.compareAtPrice, null);
  assert.equal(nul.success, true);
  assert.equal(nul.data.compareAtPrice, null);
  assert.equal(num.success, true);
  assert.equal(num.data.compareAtPrice, 1200);
});

test("checkoutSchema & trackSchema normalize BD phones and order prefix", () => {
  const co = val.checkoutSchema.safeParse({
    name: "Nusrat",
    phone: "+880 1711-223344",
    addr: "House 12, Road 4, Dhanmondi, Dhaka",
    area: "in",
    pay: "Cash on delivery",
  });
  assert.equal(co.success, true);
  assert.equal(co.data.phone, "01711223344");

  const tr = val.trackSchema.safeParse({ orderNo: "tw-123456", phone: "8801812345678" });
  assert.equal(tr.success, true);
  assert.equal(tr.data.orderNo, "123456");
  assert.equal(tr.data.phone, "01812345678");
});
