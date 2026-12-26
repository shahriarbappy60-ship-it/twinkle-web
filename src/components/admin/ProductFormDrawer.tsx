"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { CategoryName } from "@/data/products";
import { CATEGORY_VALUES, slugifyProduct } from "@/lib/cms-validation";
import type { ProductDTO } from "@/lib/db";
import { cn } from "@/lib/cn";

const AGE_LABELS = ["0–3 m", "3–6 m", "6–12 m", "1–2 y", "2–3 y", "3–5 y"];

export function ProductFormDrawer({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean;
  product: ProductDTO | null;
  onClose: () => void;
  onSaved: (saved: ProductDTO) => void;
}) {
  const isEdit = Boolean(product);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<CategoryName>("Clothing");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [stock, setStock] = useState("20");
  const [minAge, setMinAge] = useState(0);
  const [maxAge, setMaxAge] = useState(2);
  const [material, setMaterial] = useState("");
  const [sizesText, setSizesText] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("/products/p1.jpg");
  const [featured, setFeatured] = useState(false);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (product) {
      setName(product.name);
      setSlug(product.slug);
      setSlugTouched(true);
      setCategory(product.category);
      setPrice(String(product.price));
      setCompareAtPrice(product.compareAtPrice ? String(product.compareAtPrice) : "");
      setStock(String(product.stock));
      setMinAge(product.minAge);
      setMaxAge(product.maxAge);
      setMaterial(product.material);
      setSizesText(product.sizes.join(", "));
      setDescription(product.description);
      setImage(product.image);
      setFeatured(Boolean(product.featured));
      setActive(product.active);
    } else {
      setName("");
      setSlug("");
      setSlugTouched(false);
      setCategory("Clothing");
      setPrice("");
      setCompareAtPrice("");
      setStock("20");
      setMinAge(0);
      setMaxAge(2);
      setMaterial("100% combed cotton");
      setSizesText("");
      setDescription("");
      setImage("/products/p1.jpg");
      setFeatured(false);
      setActive(true);
    }
  }, [open, product]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const sizes = sizesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: name.trim(),
        slug: (slug || slugifyProduct(name)).trim(),
        category,
        price: Number(price),
        compareAtPrice: compareAtPrice.trim() ? Number(compareAtPrice) : null,
        stock: Number(stock),
        minAge,
        maxAge,
        material: material.trim(),
        sizes,
        description: description.trim(),
        image: image.trim(),
        featured,
        active,
      };

      const res = await fetch(
        isEdit ? `/api/admin/products/${product!.id}` : "/api/admin/products",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        product?: ProductDTO;
        error?: string;
      };
      if (!res.ok || !data.product) {
        setError(data.error || "Could not save product");
        return;
      }
      onSaved(data.product);
      onClose();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[2px]">
      <div
        className="w-full max-w-[520px] bg-bg border-l border-line h-full flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? "Edit product" : "Add product"}
      >
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-surface">
          <div>
            <h2 className="font-display font-semibold text-xl">
              {isEdit ? "Edit product" : "Add new product"}
            </h2>
            <p className="text-xs text-mute">
              Saves straight to Cloudflare D1
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-soft grid place-items-center text-mute hover:text-ink cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="rounded-2xl bg-err/10 border border-err/30 px-4 py-3 text-xs font-semibold text-err">
              {error}
            </div>
          )}

          <div className="flex gap-4 items-center rounded-2xl bg-surface border border-line p-3">
            <img
              src={image || "/products/p1.jpg"}
              alt="Preview"
              className="w-16 h-16 rounded-xl object-cover bg-soft shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/products/p1.jpg";
              }}
            />
            <div className="flex-1 min-w-0">
              <label htmlFor="pf-image" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Image URL or path
              </label>
              <input
                id="pf-image"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                required
                placeholder="/products/p1.jpg or https://..."
                className="w-full h-10 px-3 rounded-xl bg-soft border border-line text-xs outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pf-name" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              Product name
            </label>
            <input
              id="pf-name"
              value={name}
              onChange={(e) => {
                const v = e.target.value;
                setName(v);
                if (!slugTouched) setSlug(slugifyProduct(v));
              }}
              required
              placeholder="Organic muslin romper"
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-slug" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                URL slug
              </label>
              <input
                id="pf-slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="organic-muslin-romper"
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta font-mono"
              />
            </div>
            <div>
              <label htmlFor="pf-cat" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Aisle
              </label>
              <select
                id="pf-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryName)}
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
              >
                {CATEGORY_VALUES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="pf-price" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Price (৳)
              </label>
              <input
                id="pf-price"
                type="number"
                min={1}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="890"
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="pf-compare" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Old price
              </label>
              <input
                id="pf-compare"
                type="number"
                min={1}
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="Optional"
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="pf-stock" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Stock qty
              </label>
              <input
                id="pf-stock"
                type="number"
                min={0}
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta tabular-nums"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-min-age" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                From age
              </label>
              <select
                id="pf-min-age"
                value={minAge}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setMinAge(v);
                  if (maxAge < v) setMaxAge(v);
                }}
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
              >
                {AGE_LABELS.map((label, idx) => (
                  <option key={label} value={idx}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pf-max-age" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                To age
              </label>
              <select
                id="pf-max-age"
                value={maxAge}
                onChange={(e) => setMaxAge(Number(e.target.value))}
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
              >
                {AGE_LABELS.map((label, idx) => (
                  <option key={label} value={idx} disabled={idx < minAge}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-material" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Material
              </label>
              <input
                id="pf-material"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="100% combed cotton"
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
              />
            </div>
            <div>
              <label htmlFor="pf-sizes" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Sizes (comma separated)
              </label>
              <input
                id="pf-sizes"
                value={sizesText}
                onChange={(e) => setSizesText(e.target.value)}
                placeholder="0–3 m, 3–6 m, 6–12 m"
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pf-desc" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              Short description
            </label>
            <textarea
              id="pf-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Soft everyday essentials crafted for calm mornings."
              className="w-full p-3.5 rounded-2xl bg-soft border border-line text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label
              className={cn(
                "flex items-center justify-between gap-2 px-4 h-11 rounded-2xl border cursor-pointer text-sm font-semibold",
                featured ? "border-brand-cta bg-brand-soft/60 text-brand-cta" : "border-line bg-soft text-mute"
              )}
            >
              <span>Home Featured</span>
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-brand-cta w-4 h-4"
              />
            </label>
            <label
              className={cn(
                "flex items-center justify-between gap-2 px-4 h-11 rounded-2xl border cursor-pointer text-sm font-semibold",
                active ? "border-ok bg-ok/10 text-ok" : "border-line bg-soft text-mute"
              )}
            >
              <span>Active (Live)</span>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-ok w-4 h-4"
              />
            </label>
          </div>

          <div className="pt-3 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-full bg-soft text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : isEdit ? "Save changes" : "Add product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
