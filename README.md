# Twinkle — Where Love Begins

A calm, modern baby-essentials storefront built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Zustand**, **Framer Motion**, and **Zod** — designed for families in Bangladesh.

## Features

- **Brand-aligned Design System** — Periwinkle (`#677DB9`), Twilight Indigo (`#485B95`), and Cloud White across Light (*Morning Cloud*) and Dark (*Velvet Periwinkle*) modes
- **Shop & Filtering** — 28 balanced baby essentials across 6 aisles with URL-synced search, age & sort filters, `Cmd/Ctrl+K` quick search, and Slide-Over Bag Drawer with free-delivery progress (`৳3,000+`)
- **Twinkle Care Hub (`/care`)** — 6 AAP/WHO-grounded, step-by-step care guides with tickable persisted checklists, age-smart product suggestions, and Bangladesh weather/AC tips
- **Gift Box Studio (`/gift-box`)** — Live 4-slot box builder with ribbon picker and handwritten note preview
- **Grow With Me (`/grow`)** — Private local birth/due-date stage finder synced with Shop & Care
- **Hospital Checklist (`/checklist`)** — Categorized newborn packing list with live readiness meter
- **Guest Checkout & Tracking** — Zod-validated Bangladesh phone handling (`+880` normalization), `/terms`, `/privacy`, `/support`, and 4-step `/track` timeline *(local preview mode)*
- **Production Hardening** — Security headers, error/loading boundaries, JSON-LD schema (`Organization`, `Product`, `BreadcrumbList`, `FAQPage`), `sitemap.xml`, and `robots.txt`

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

Copy `.env.example` to `.env.local` and set your live domain:

```env
NEXT_PUBLIC_SITE_URL=https://yourdomain.com
```

## Deploy (Cloudflare Workers)

Pre-configured with `@opennextjs/cloudflare` (`wrangler.jsonc` & `open-next.config.ts`).

- **From CLI:**
  ```bash
  npx wrangler login
  npm run deploy
  ```
- **From Cloudflare Dashboard (GitHub auto-deploy):**
  1. Go to **Workers & Pages → Create → Import a repository** and select `twinkle-web`
  2. Build command: `npx opennextjs-cloudflare build`
  3. Deploy command: `npx opennextjs-cloudflare deploy`
  4. Add env var: `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`
