"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { CategoryName } from "@/data/products";
import { isExpired, isExpirySoon } from "@/lib/catalog-utils";
import { CATEGORY_VALUES, slugifyProduct } from "@/lib/cms-validation";
import type { AdminProductDTO } from "@/lib/db";
import { cn } from "@/lib/cn";

const AGE_LABELS = ["0–3 m", "3–6 m", "6–12 m", "1–2 y", "2–3 y", "3–5 y"];

interface VariantRowDraft {
  size: string;
  sku: string;
  stock: string;
}

async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read this image"));
      el.src = objectUrl;
    });

    const MAX_DIM = 900;
    const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image compression unavailable");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const toBlob = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

    let blob = await toBlob("image/webp", 0.82);
    let mime = "image/webp";
    let ext = "webp";
    if (!blob || blob.size === 0 || blob.type !== "image/webp") {
      blob = await toBlob("image/jpeg", 0.84);
      mime = "image/jpeg";
      ext = "jpg";
    }
    if (!blob) throw new Error("Could not compress image");

    if (blob.size > 1_500_000) {
      const smaller = await toBlob(mime, 0.65);
      if (smaller) blob = smaller;
    }

    return new File([blob], `product.${ext}`, { type: mime });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const MAX_PRODUCT_IMAGES = 9; // 1 main + up to 8 gallery images
const BMS_KEYWORD_RE = /\b(formula|infant milk|lactogen|nan\b|s-?26|enfamil|similac|aptamil|feeding bottle|nipple|teat|pacifier)\b/i;

export function ProductFormDrawer({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean;
  product: AdminProductDTO | null;
  onClose: () => void;
  onSaved: (saved: AdminProductDTO) => void;
}) {
  const isEdit = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<CategoryName>("Clothing");
  const [price, setPrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [costPrice, setCostPrice] = useState("0");
  const [stock, setStock] = useState("20");
  const [variantRows, setVariantRows] = useState<VariantRowDraft[]>([]);
  const [minAge, setMinAge] = useState(0);
  const [maxAge, setMaxAge] = useState(2);
  const [material, setMaterial] = useState("");
  const [netWeight, setNetWeight] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [isBms, setIsBms] = useState(false);
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [urlDraft, setUrlDraft] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setUploadNote("");
    setUrlDraft("");
    setShowUrlInput(false);
    setDragging(false);
    if (product) {
      setName(product.name);
      setSlug(product.slug);
      setSlugTouched(true);
      setCategory(product.category);
      setPrice(String(product.price));
      setCompareAtPrice(product.compareAtPrice ? String(product.compareAtPrice) : "");
      setCostPrice(String(product.costPrice ?? 0));
      setStock(String(product.stock));
      const sizedVariants = (product.variants ?? []).filter((v) => v.size.trim().length > 0);
      setVariantRows(
        sizedVariants.map((v) => ({
          size: v.size,
          sku: v.sku ?? "",
          stock: String(v.stock),
        }))
      );
      setMinAge(product.minAge);
      setMaxAge(product.maxAge);
      setMaterial(product.material);
      setNetWeight(product.netWeight ?? "");
      setExpiryDate(product.expiryDate ?? "");
      setIsBms(Boolean(product.isBms));
      setDescription(product.description);
      const initialImgs = [
        product.image,
        ...(product.gallery ?? []).filter((g) => g && g !== product.image),
      ].filter(Boolean);
      setImages(Array.from(new Set(initialImgs)).slice(0, MAX_PRODUCT_IMAGES));
      setFeatured(Boolean(product.featured) && !product.isBms);
      setActive(product.active);
    } else {
      setName("");
      setSlug("");
      setSlugTouched(false);
      setCategory("Clothing");
      setPrice("");
      setCompareAtPrice("");
      setCostPrice("0");
      setStock("20");
      setVariantRows([]);
      setMinAge(0);
      setMaxAge(2);
      setMaterial("100% combed cotton");
      setNetWeight("");
      setExpiryDate("");
      setIsBms(false);
      setDescription("");
      setImages([]);
      setFeatured(false);
      setActive(true);
    }
  }, [open, product]);

  useEffect(() => {
    if (!error) return;
    errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [error]);

  useEffect(() => {
    if (!open) return;
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeBtn = drawerRef.current?.querySelector<HTMLElement>("[aria-label='Close']");
    closeBtn?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!saving && !uploading) onClose();
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      lastFocusRef.current?.focus();
    };
  }, [open, onClose, saving, uploading]);

  if (!open) return null;

  const hasSizedVariants = variantRows.length > 0;
  const computedTotalStock = hasSizedVariants
    ? variantRows.reduce((sum, v) => sum + Math.max(0, Math.floor(Number(v.stock) || 0)), 0)
    : Math.max(0, Math.floor(Number(stock) || 0));

  const handleFilesSelected = async (fileList: FileList | File[] | null | undefined) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;
    setError("");
    setUploadNote("");

    const remaining = MAX_PRODUCT_IMAGES - images.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_PRODUCT_IMAGES} photos per product.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const queue = files.slice(0, remaining);
    const truncated = files.length > remaining;
    setUploading(true);

    const addedUrls: string[] = [];
    let totalBytes = 0;
    const failedNames: string[] = [];

    try {
      for (let i = 0; i < queue.length; i++) {
        const file = queue[i];
        setUploadNote(`Uploading ${i + 1}/${queue.length}...`);
        try {
          const optimized = await compressImage(file);
          const formData = new FormData();
          formData.append("file", optimized);

          const res = await fetch("/api/admin/upload", {
            method: "POST",
            body: formData,
          });
          const data = (await res.json().catch(() => ({}))) as {
            url?: string;
            sizeBytes?: number;
            error?: string;
          };
          if (!res.ok || !data.url) {
            failedNames.push(file.name);
            continue;
          }
          addedUrls.push(data.url);
          totalBytes += data.sizeBytes ?? optimized.size;
        } catch {
          failedNames.push(file.name);
        }
      }

      if (addedUrls.length > 0) {
        setImages((prev) => Array.from(new Set([...prev, ...addedUrls])).slice(0, MAX_PRODUCT_IMAGES));
        const kb = Math.max(1, Math.round(totalBytes / 1024));
        const label = addedUrls.length === 1 ? "photo" : "photos";
        setUploadNote(
          `Uploaded ${addedUrls.length} ${label} · ${kb} KB${truncated ? ` (limit ${MAX_PRODUCT_IMAGES})` : ""}`
        );
      } else {
        setUploadNote("");
      }

      if (failedNames.length > 0) {
        setError(`Could not upload: ${failedNames.join(", ")}`);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddUrl = () => {
    const clean = urlDraft.trim();
    if (!clean) return;
    if (!((clean.startsWith("/") && !clean.startsWith("//")) || clean.startsWith("https://"))) {
      setError("Image URL must start with / or https://");
      return;
    }
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setError(`Maximum ${MAX_PRODUCT_IMAGES} photos per product.`);
      return;
    }
    if (images.includes(clean)) {
      setUrlDraft("");
      return;
    }
    setError("");
    setImages((prev) => [...prev, clean]);
    setUrlDraft("");
  };

  const moveImage = (from: number, to: number) => {
    setImages((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const makeMainImage = (idx: number) => {
    if (idx <= 0) return;
    moveImage(idx, 0);
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading || saving) return;
    setError("");

    const cleanedImages = images.map((u) => u.trim()).filter(Boolean);
    if (cleanedImages.length === 0) {
      setError("Upload at least one product image or add an image URL.");
      return;
    }
    for (const u of cleanedImages) {
      if (!((u.startsWith("/") && !u.startsWith("//")) || u.startsWith("https://"))) {
        setError("Every image must be a relative /path or an https:// URL.");
        return;
      }
    }
    const cleanImg = cleanedImages[0];
    const cleanGallery = cleanedImages.slice(1, MAX_PRODUCT_IMAGES);

    const effectiveSlug = slugifyProduct((slug || name).trim());
    if (!effectiveSlug) {
      setError("Enter a valid English URL slug (letters, numbers, hyphens).");
      return;
    }

    const numericPrice = Number(price);
    const numericCompare = compareAtPrice.trim() ? Number(compareAtPrice) : null;
    if (!Number.isInteger(numericPrice) || numericPrice < 1) {
      setError("Selling price must be a whole BDT amount (at least ৳1).");
      return;
    }
    if (!isBms && numericCompare !== null) {
      if (!Number.isInteger(numericCompare) || numericCompare <= numericPrice) {
        setError("Old price must be a whole number higher than the selling price.");
        return;
      }
    }

    const seenSizes = new Set<string>();
    const cleanedVariants: { size: string; sku: string; stock: number }[] = [];
    for (let i = 0; i < variantRows.length; i++) {
      const cleanSize = variantRows[i].size.trim();
      if (!cleanSize) {
        setError(`Size row ${i + 1} cannot be blank.`);
        return;
      }
      const key = cleanSize.toLowerCase();
      if (seenSizes.has(key)) {
        setError(`Duplicate size "${cleanSize}" is not allowed.`);
        return;
      }
      seenSizes.add(key);
      const varStock = Number(variantRows[i].stock || 0);
      if (!Number.isInteger(varStock) || varStock < 0) {
        setError(`Enter a valid whole-number stock for size "${cleanSize}".`);
        return;
      }
      cleanedVariants.push({
        size: cleanSize,
        sku: variantRows[i].sku.trim(),
        stock: varStock,
      });
    }

    const numericCost = Number(costPrice || 0);
    const numericStock = cleanedVariants.length > 0 ? computedTotalStock : Number(stock || 0);
    if (!Number.isInteger(numericCost) || numericCost < 0 || !Number.isInteger(numericStock) || numericStock < 0) {
      setError("Cost and stock must be non-negative whole numbers.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: effectiveSlug,
        category,
        price: numericPrice,
        compareAtPrice: isBms ? null : numericCompare,
        costPrice: numericCost,
        stock: numericStock,
        minAge,
        maxAge,
        material: material.trim(),
        netWeight: netWeight.trim(),
        expiryDate: expiryDate.trim() || null,
        isBms,
        sizes: cleanedVariants.map((v) => v.size),
        variants: cleanedVariants,
        description: description.trim(),
        image: cleanImg,
        gallery: cleanGallery,
        featured: isBms ? false : featured,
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
      if (res.status === 401) {
        window.location.replace("/admin/login");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        product?: AdminProductDTO;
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

  const bmsKeywordSuggested = !isBms && BMS_KEYWORD_RE.test(`${name} ${description}`);
  const complementaryUnder6mWarn =
    category === "Nutrition" && !isBms && minAge < 2 && !bmsKeywordSuggested;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving && !uploading) onClose();
      }}
    >
      <div
        ref={drawerRef}
        className="w-full max-w-[520px] bg-bg border-l border-line h-[100dvh] flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? "Edit product" : "Add product"}
      >
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-line flex items-center justify-between gap-3 bg-surface shrink-0">
          <h2 className="font-display font-semibold text-lg sm:text-xl truncate">
            {isEdit ? "Edit product" : "New product"}
          </h2>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-soft grid place-items-center text-mute hover:text-ink cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {error && (
            <div
              ref={errorRef}
              role="alert"
              className="rounded-2xl bg-err/10 border border-err/30 px-4 py-3 text-xs font-semibold text-err"
            >
              {error}
            </div>
          )}

          {/* Multi-Image Gallery Uploader */}
          <div className="space-y-2.5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFilesSelected(e.dataTransfer.files);
              }}
              className={cn(
                "rounded-2xl border-2 border-dashed p-3.5 transition-colors space-y-3",
                dragging
                  ? "border-brand-cta bg-brand-soft/40"
                  : "border-line-strong bg-surface"
              )}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-mute">
                    Product photos ({images.length}/{MAX_PRODUCT_IMAGES})
                  </p>
                  {uploadNote && (
                    <p className="text-[11px] text-ok font-semibold mt-0.5 leading-tight">
                      {uploadNote}
                    </p>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={uploading || images.length >= MAX_PRODUCT_IMAGES}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3.5 rounded-full bg-brand-cta text-brand-cta-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-brand-cta-hover transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {uploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    {uploading ? "Uploading..." : images.length > 0 ? "Add photos" : "Choose photos"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((v) => !v)}
                    className="h-9 px-3 rounded-full bg-soft text-xs font-semibold text-mute hover:text-ink inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    URL
                  </button>
                </div>
              </div>

              {images.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {images.map((src, idx) => (
                    <div
                      key={`${src}-${idx}`}
                      className={cn(
                        "group relative rounded-xl overflow-hidden bg-soft border",
                        idx === 0 ? "border-brand-cta ring-1 ring-brand-cta/30" : "border-line"
                      )}
                    >
                      <div className="aspect-square relative">
                        <img
                          src={src}
                          alt={idx === 0 ? "Main photo" : `Photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = "/brand/twinkle-mark.png";
                          }}
                        />
                        {idx === 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-brand-cta text-brand-cta-ink text-[9.5px] font-bold uppercase tracking-wide">
                            Main
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          aria-label={`Remove photo ${idx + 1}`}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#0e1220]/75 text-white grid place-items-center hover:bg-err transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-0.5 px-1 py-1 bg-surface border-t border-line">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, idx - 1)}
                          aria-label={`Move photo ${idx + 1} left`}
                          className="w-6 h-6 rounded-md hover:bg-soft grid place-items-center text-mute hover:text-ink disabled:opacity-30 cursor-pointer disabled:cursor-default"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        {idx > 0 ? (
                          <button
                            type="button"
                            onClick={() => makeMainImage(idx)}
                            aria-label={`Make photo ${idx + 1} main`}
                            title="Set as main photo"
                            className="h-6 px-1.5 rounded-md hover:bg-brand-soft text-[10px] font-bold text-brand-cta inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <Star className="w-2.5 h-2.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-brand-cta tabular-nums">
                            #1
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, idx + 1)}
                          aria-label={`Move photo ${idx + 1} right`}
                          className="w-6 h-6 rounded-md hover:bg-soft grid place-items-center text-mute hover:text-ink disabled:opacity-30 cursor-pointer disabled:cursor-default"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-5 rounded-xl bg-soft/60 border border-line text-center flex flex-col items-center gap-1.5 hover:bg-soft transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-6 h-6 text-mute/70" />
                  <span className="text-xs font-semibold text-mute">
                    Select one or multiple photos
                  </span>
                </button>
              )}
            </div>

            {showUrlInput && (
              <div className="flex gap-2">
                <input
                  id="pf-image"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddUrl();
                    }
                  }}
                  placeholder="/products/photo.jpg or https://..."
                  aria-label="Image URL or path"
                  className="flex-1 min-w-0 h-11 sm:h-10 px-3.5 rounded-xl bg-soft border border-line text-base sm:text-xs outline-none focus:border-brand-cta"
                />
                <button
                  type="button"
                  onClick={handleAddUrl}
                  className="h-11 sm:h-10 px-4 rounded-xl bg-brand-cta text-brand-cta-ink text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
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
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-slug" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                URL slug
              </label>
              <input
                id="pf-slug"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="organic-muslin-romper"
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta font-mono"
              />
            </div>
            <div>
              <label htmlFor="pf-cat" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Aisle
              </label>
              <select
                id="pf-cat"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as CategoryName;
                  setCategory(nextCat);
                  if (nextCat === "Nutrition" && !isEdit && minAge < 2 && !isBms) {
                    setMinAge(2);
                    if (maxAge < 2) setMaxAge(4);
                  }
                }}
                className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              >
                {CATEGORY_VALUES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="pf-price" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Price (৳)
              </label>
              <input
                id="pf-price"
                type="number"
                min={1}
                step="1"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="890"
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta tabular-nums"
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
                step="1"
                disabled={isBms}
                value={isBms ? "" : compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder={isBms ? "No promo" : "Optional"}
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta tabular-nums disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="pf-cost" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Cost (৳)
              </label>
              <input
                id="pf-cost"
                type="number"
                min={0}
                step="1"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0"
                className="w-full h-11 px-3 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta tabular-nums"
              />
            </div>
          </div>

          {/* Per-Size Stock Variants */}
          <div className="rounded-2xl bg-surface border border-line p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-mute">
                Inventory {hasSizedVariants ? `(Total: ${computedTotalStock})` : ""}
              </p>
              <button
                type="button"
                onClick={() =>
                  setVariantRows((prev) => [...prev, { size: "", sku: "", stock: "0" }])
                }
                className="h-8 sm:h-7 px-3 sm:px-2.5 rounded-full bg-brand-soft text-brand-cta text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3 h-3" /> Add size
              </button>
            </div>

            {!hasSizedVariants ? (
              <div>
                <label htmlFor="pf-stock" className="block text-[11px] font-semibold text-mute mb-1">
                  Stock qty
                </label>
                <input
                  id="pf-stock"
                  type="number"
                  min={0}
                  step="1"
                  required
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full h-11 sm:h-10 px-3 rounded-xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta tabular-nums"
                />
              </div>
            ) : (
              <div className="space-y-2.5 sm:space-y-2">
                {variantRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-soft/45 border border-line/70 p-2.5 grid grid-cols-[1fr_80px_36px] sm:grid-cols-[1fr_0.8fr_80px_36px] gap-2 items-center sm:rounded-none sm:bg-transparent sm:border-0 sm:p-0"
                  >
                    <input
                      value={row.size}
                      onChange={(e) =>
                        setVariantRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, size: e.target.value } : r))
                        )
                      }
                      required
                      placeholder="Size (e.g. 0–3 m)"
                      aria-label={`Variant ${idx + 1} size`}
                      className="min-w-0 h-10 sm:h-9 px-3 sm:px-2.5 rounded-xl bg-surface sm:bg-soft border border-line text-sm sm:text-xs outline-none focus:border-brand-cta"
                    />
                    <input
                      value={row.sku}
                      onChange={(e) =>
                        setVariantRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, sku: e.target.value } : r))
                        )
                      }
                      placeholder="SKU"
                      aria-label={`Variant ${idx + 1} SKU`}
                      className="col-span-3 sm:col-span-1 order-4 sm:order-none min-w-0 h-10 sm:h-9 px-3 sm:px-2.5 rounded-xl bg-surface sm:bg-soft border border-line text-sm sm:text-xs font-mono outline-none focus:border-brand-cta"
                    />
                    <input
                      type="number"
                      min={0}
                      step="1"
                      required
                      value={row.stock}
                      onChange={(e) =>
                        setVariantRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, stock: e.target.value } : r))
                        )
                      }
                      placeholder="Qty"
                      aria-label={`Variant ${idx + 1} stock`}
                      className="min-w-0 h-10 sm:h-9 px-2.5 sm:px-2 rounded-xl bg-surface sm:bg-soft border border-line text-sm sm:text-xs tabular-nums outline-none focus:border-brand-cta"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVariantRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove size ${row.size || idx + 1}`}
                      className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-surface sm:bg-soft border border-line sm:border-0 hover:bg-err/10 hover:text-err grid place-items-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                className="w-full h-11 px-3 sm:px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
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
                className="w-full h-11 px-3 sm:px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              >
                {AGE_LABELS.map((label, idx) => (
                  <option key={label} value={idx} disabled={idx < minAge}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pf-material" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              Material
            </label>
            <input
              id="pf-material"
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder="100% combed cotton"
              className="w-full h-11 px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-weight" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                Net weight
              </label>
              <input
                id="pf-weight"
                value={netWeight}
                onChange={(e) => setNetWeight(e.target.value)}
                placeholder="e.g. 400g"
                maxLength={40}
                className="w-full h-11 px-3 sm:px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
            <div>
              <label htmlFor="pf-expiry" className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
                <span>Expiry date</span>
                {expiryDate && isExpired(expiryDate) ? (
                  <span className="text-err normal-case font-semibold">Expired</span>
                ) : expiryDate && isExpirySoon(expiryDate, 6) ? (
                  <span className="text-amber-600 dark:text-amber-400 normal-case font-semibold">
                    &lt;6m left
                  </span>
                ) : null}
              </label>
              <input
                id="pf-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full h-11 px-3 sm:px-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          <label
            className={cn(
              "flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border cursor-pointer text-xs sm:text-sm",
              isBms
                ? "border-amber-500/60 bg-amber-500/10 text-ink"
                : "border-line bg-soft text-mute"
            )}
          >
            <span className="min-w-0">
              <span className="block font-semibold text-ink">
                Regulated BMS item
              </span>
              <span className="block text-[11px] text-mute leading-snug">
                No discounts, Gift Box, or Featured spots (infant milk / feeding bottles).
              </span>
            </span>
            <input
              type="checkbox"
              checked={isBms}
              onChange={(e) => {
                const next = e.target.checked;
                setIsBms(next);
                if (next) {
                  setCompareAtPrice("");
                  setFeatured(false);
                }
              }}
              className="accent-amber-600 w-4 h-4 shrink-0"
            />
          </label>

          {bmsKeywordSuggested && (
            <p className="rounded-xl bg-amber-500/12 border border-amber-500/30 px-3.5 py-2 text-[11px] text-ink font-medium leading-snug">
              Note: Infant formula, milk powder, feeding bottles, teats, and pacifiers must be marked as Regulated BMS items under Bangladesh BMS Act 2013.
            </p>
          )}
          {complementaryUnder6mWarn && (
            <p className="rounded-xl bg-amber-500/12 border border-amber-500/30 px-3.5 py-2 text-[11px] text-ink font-medium leading-snug">
              WHO / Bangladesh BMS reminder: complementary baby foods &amp; cereals should start at 6+ months (min age &ldquo;6–12 m&rdquo;); avoid honey under 12 months.
            </p>
          )}

          <div>
            <label htmlFor="pf-desc" className="block text-[11px] font-bold uppercase tracking-wider text-mute mb-1">
              Short description
            </label>
            <textarea
              id="pf-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description"
              className="w-full p-3.5 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-1">
            <label
              className={cn(
                "flex items-center justify-between gap-2 px-3 sm:px-4 h-11 rounded-2xl border text-xs sm:text-sm font-semibold",
                isBms
                  ? "border-line bg-soft/60 text-mute/60 cursor-not-allowed"
                  : featured
                    ? "border-brand-cta bg-brand-soft/60 text-brand-cta cursor-pointer"
                    : "border-line bg-soft text-mute cursor-pointer"
              )}
            >
              <span className="truncate">Featured</span>
              <input
                type="checkbox"
                disabled={isBms}
                checked={isBms ? false : featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-brand-cta w-4 h-4 shrink-0 disabled:opacity-50"
              />
            </label>
            <label
              className={cn(
                "flex items-center justify-between gap-2 px-3 sm:px-4 h-11 rounded-2xl border cursor-pointer text-xs sm:text-sm font-semibold",
                active ? "border-ok bg-ok/10 text-ok" : "border-line bg-soft text-mute"
              )}
            >
              <span className="truncate">Live</span>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-ok w-4 h-4 shrink-0"
              />
            </label>
          </div>
          </div>

          {/* Sticky action footer */}
          <div className="shrink-0 border-t border-line bg-surface px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex gap-3">
            <button
              type="button"
              disabled={saving || uploading}
              onClick={onClose}
              className="h-11 px-5 rounded-full bg-soft text-sm font-semibold cursor-pointer shrink-0 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex-1 h-11 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : uploading ? "Uploading image..." : isEdit ? "Save changes" : "Add product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
