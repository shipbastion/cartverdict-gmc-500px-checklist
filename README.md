# 2026–2027 Google Merchant Center `500x500px` Image & Misrepresentation Pre-Flight Checklist

[![Live Interactive Companion](https://img.shields.io/badge/Live_Checklist-GitHub_Pages-047857?logo=githubpages&logoColor=white)](https://shipbastion.github.io/cartverdict-gmc-500px-checklist/)
[![Free 500x500px Image Checker](https://img.shields.io/badge/Free_Tool-500x500px_Image_Check-0f172a)](https://cartverdict.shipbastion.com/tools/image-500-check)
[![18-Point GMC Pre-Audit](https://img.shields.io/badge/CartVerdict-18--Point_Pre--Audit-047857)](https://cartverdict.shipbastion.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![Built by ShipBastion](https://img.shields.io/badge/Built_by-ShipBastion-4f46e5)](https://shipbastion.com)

> **Prepare your Shopify, WooCommerce, or custom storefront before Google Merchant Center's universal `500x500px` product image enforcement on January 31, 2027 — and eliminate the 18 storefront misrepresentation triggers reviewers flag before spending a limited review request.**

- **Free Online 500x500px Image Checker (no login, reads file headers only):** [cartverdict.shipbastion.com/tools/image-500-check](https://cartverdict.shipbastion.com/tools/image-500-check)
- **Free 18-Point GMC Misrepresentation Pre-Audit:** [cartverdict.shipbastion.com](https://cartverdict.shipbastion.com)
- **GMC Compliance Guides:** [cartverdict.shipbastion.com/guides](https://cartverdict.shipbastion.com/guides) · [2027 `500x500px` Image Rule Guide](https://cartverdict.shipbastion.com/guides/google-merchant-center-500x500-image-rule-2027) · [Fix GMC Misrepresentation on Shopify](https://cartverdict.shipbastion.com/guides/fix-google-merchant-center-misrepresentation-shopify)
- **Interactive Web Companion (GitHub Pages):** [shipbastion.github.io/cartverdict-gmc-500px-checklist](https://shipbastion.github.io/cartverdict-gmc-500px-checklist/)

---

## What Changes on January 31, 2027? (`500x500px` Universal Rule)

Starting **January 31, 2027**, Google Merchant Center enforces a universal **`500 x 500 px` minimum dimension** for main product images (`image_link`) across **all product categories** — retiring the legacy `100 x 100 px` (non-apparel) and `250 x 250 px` (apparel) minimums.

| Requirement | Legacy Minimum | Universal Enforcement (Jan 31, 2027) | Recommended Target |
| :--- | :--- | :--- | :--- |
| **Non-apparel `image_link`** | `100 x 100 px` | **`500 x 500 px` minimum** | `1000 x 1000 px` – `1500 x 1500 px` |
| **Apparel `image_link`** | `250 x 250 px` | **`500 x 500 px` minimum** | `1000 x 1000 px` – `1500 x 1500 px` |
| **Max file size / megapixels** | 16 MB / 64 MP | 16 MB / 64 MP | `< 2 MB` WebP or progressive JPEG |
| **Allowed formats** | JPEG, PNG, WebP, GIF, BMP, TIFF | JPEG, PNG, WebP, GIF, BMP, TIFF (no SVG) | JPEG or WebP (non-animated) |
| **Overlays & watermarks** | Prohibited | Prohibited | Clean product shot, zero badges/text |

### Why Merchants Accidentally Fail the `500x500px` Rule
1. **CDN resize parameters in feeds & structured data:** Shopify themes or feed apps sometimes output `?width=300` or `_400x400.jpg` in `og:image`, Product JSON-LD, or `image_link` even when the master upload is `2000x2000px`.
2. **Legacy variant thumbnails:** Older color/size variants imported from suppliers or dropship apps often stay stuck at `300x300px` or `450x450px` while only the hero product image was upgraded.
3. **Rectangular crops where one axis is `< 500px`:** A `1200 x 480 px` landscape banner image fails because **both width and height** must be `>= 500 px`.
4. **Hotlink / `robots.txt` blocks on `Googlebot-Image`:** If your CDN or `robots.txt` blocks `Googlebot-Image` or `Storebot-Google`, Google cannot re-crawl updated high-res images.

---

## Included MIT Tools & Drop-In Templates

| File | Purpose | How to Use |
| :--- | :--- | :--- |
| [`templates/check-image-dimensions.mjs`](./templates/check-image-dimensions.mjs) | Zero-dependency Node 18+ CLI auditor for `< 500x500px` images (reads only PNG/JPEG/GIF/WebP/AVIF header bytes) | `node templates/check-image-dimensions.mjs --csv feed.csv --column image_link` |
| [`templates/shopify-product-jsonld.liquid`](./templates/shopify-product-jsonld.liquid) | Clean Shopify `Product` + per-variant `Offer` + `MerchantReturnPolicy` JSON-LD snippet preventing price & availability mismatches | Drop into `snippets/cartverdict-product-jsonld.liquid` and render on product templates |
| [`docs/index.html`](./docs/index.html) | Interactive static checklist & copy-paste companion hosted on GitHub Pages | [Open live interactive checklist](https://shipbastion.github.io/cartverdict-gmc-500px-checklist/) |

### Quick Local Audit (`templates/check-image-dimensions.mjs`)

Audit raw URLs, a text list, or your exported Merchant Center CSV feed locally in seconds — no `npm install` required:

```bash
# Audit individual product image URLs
node templates/check-image-dimensions.mjs \
  https://yourstore.com/cdn/shop/files/product-a.jpg \
  https://yourstore.com/cdn/shop/files/product-b.webp

# Audit an entire Google Merchant Center CSV feed (reads the `image_link` column)
node templates/check-image-dimensions.mjs --csv merchant-feed.csv --column image_link

# Emit machine-readable JSON for CI/scripts (exits 1 if any image is < 500x500px)
node templates/check-image-dimensions.mjs --file product-images.txt --json
```

Prefer a zero-install browser check on your live storefront? Run **[CartVerdict's Free 500x500px Image Check](https://cartverdict.shipbastion.com/tools/image-500-check)**.

---

## Platform Playbooks: Fixing `500x500px` & Structured Data

### Shopify Step-by-Step
1. **Audit your theme's Liquid image filters:** Search your theme (`sections/main-product.liquid`, `snippets/meta-tags.liquid`, JSON-LD snippets) for small widths like `image_url: width: 300`, `img_url: '400x'`, or `width: 480`. Upgrade product hero, `og:image`, and JSON-LD images to at least `image_url: width: 1200`.
2. **Replace low-res master uploads & variant images:** In **Shopify Admin → Products**, filter older SKUs and replace any master or variant image whose shortest edge is `< 500 px`. Never upscale a tiny thumbnail with blur — source a clean `>= 1000 x 1000 px` original.
3. **Eliminate price & availability mismatches with clean JSON-LD:** Drop [`templates/shopify-product-jsonld.liquid`](./templates/shopify-product-jsonld.liquid) into `snippets/` and remove conflicting legacy `Product` JSON-LD blocks from third-party review/SEO apps so Google reads one exact variant price, currency, stock status, and `MerchantReturnPolicy`.
4. **Verify `robots.txt.liquid`:** Confirm `Googlebot`, `Googlebot-Image`, `Storebot-Google`, and `AdsBot-Google` are not disallowed from `/products/` or `/cdn/shop/`.
5. **Force a feed refresh:** In the **Google & YouTube Sales Channel** (or your feed app like Simprosys / Feedonomics), trigger a manual sync and check **Merchant Center → Products → Needs attention** after 24–72 hours.

Read the full walkthrough: **[Fix Google Merchant Center Misrepresentation on Shopify](https://cartverdict.shipbastion.com/guides/fix-google-merchant-center-misrepresentation-shopify)**.

### WooCommerce Step-by-Step
1. **Set minimum image sizes:** Open **WordPress Admin → Appearance → Customize → WooCommerce → Product Images** (or your block theme settings) and ensure **Main image width** is `>= 800 px` (recommended `1000–1200 px`) and thumbnail cropping does not trim either axis below `500 px`.
2. **Audit Media Library uploads:** Export your product `image_link` URLs from **Google for WooCommerce**, **CTX Feed**, or **Product Feed PRO**, then run:
   ```bash
   node templates/check-image-dimensions.mjs --csv woo-gmc-feed.csv --column image_link
   ```
3. **Regenerate thumbnails after resizing settings:** Run `wp media regenerate --yes` (WP-CLI) or use the *Regenerate Thumbnails* plugin, then purge your page cache + CDN (Cloudflare, Bunny, LiteSpeed).
4. **Ensure feed plugin outputs full-size URLs:** In your feed generator, map `image_link` to the `full` or `woocommerce_single` image size — never `thumbnail` (`150x150`) or `medium` (`300x300`).
5. **Validate structured data & caching:** Test 3 live product URLs in Google Rich Results Test to verify the cached HTML `Product` JSON-LD price and `InStock`/`OutOfStock` state match the displayed price and WooCommerce feed.

---

## The 18-Point Google Merchant Center Misrepresentation Pre-Flight Checklist

Mapped to Merchant Center's misrepresentation, landing page, image, and transparency checks (run automatically and read-only at **[cartverdict.shipbastion.com](https://cartverdict.shipbastion.com)**):

### A. Product Images & Technical Crawlability
- [ ] **1. Product images `>= 500 x 500 px`:** Every main product image and variant `image_link` is at least `500 x 500 px` (both width and height), clean without promotional badges/watermarks, and served in JPEG/PNG/WebP/GIF.
- [ ] **2. Google crawler access:** `/robots.txt` does not block `Googlebot`, `Storebot-Google`, `AdsBot-Google`, or `Googlebot-Image`, and CDN WAF rules do not serve `403`/CAPTCHA challenges to product pages.
- [ ] **3. Full HTTPS & working policy links:** Entire storefront + checkout runs on HTTPS with zero mixed-content warnings, and every footer/checkout policy link returns `HTTP 200` (no 404s or broken anchors).
- [ ] **4. Mobile viewport & non-blocking overlays:** Valid `<meta name="viewport">` and zero full-screen newsletter/age/promo popups that block product details or price on first load.

### B. Pricing, Structured Data & Product Page Integrity
- [ ] **5. Structured data parity (`Product` JSON-LD):** Schema.org `Offer` price, currency, and `InStock`/`OutOfStock` availability match the visible landing page and your GMC feed (use [`templates/shopify-product-jsonld.liquid`](./templates/shopify-product-jsonld.liquid)).
- [ ] **6. Product page essentials:** Every product page displays a clear price, currency, product description, and working Add-to-Cart / Buy button (or explicit Out-of-Stock label).
- [ ] **7. No perpetual fake discounts:** Avoid marking 80–100% of your catalog with permanent struck-through compare-at prices or fake recurring "50% off ends tonight" banners.
- [ ] **8. No off-site marketplace redirects:** Product CTAs keep shoppers on your own domain checkout instead of redirecting to Amazon, AliExpress, Etsy, or affiliate links.

### C. Storefront Policies & Contradiction Audit
- [ ] **9. Return window consistency:** Announcement bar, footer badges, product pages, FAQ, and `/policies/refund-policy` state the **exact same** return window, conditions, restocking fees, and refund timeline.
- [ ] **10. Shipping policy completeness:** Clearly state order handling time (e.g., 1–2 business days), transit time by destination, exact shipping rates/free-shipping threshold, and ensure header banners match the shipping policy.
- [ ] **11. Footer trust & legal links:** Footer links to Privacy Policy, Terms of Service, Refund/Return Policy, Shipping Policy, accepted payment methods, and only live, working social links (remove dead `#` icons).

### D. Business Identity & Trustworthiness Signals
- [ ] **12. Real physical business address:** Publish a verifiable business address (no PO boxes where disallowed, no obvious fake/placeholder street addresses, and consistent with GMC Business Information).
- [ ] **13. Contact page completeness:** Dedicated `/pages/contact` with at least two direct contact methods — a branded domain email (`support@yourstore.com`, not a throwaway free address), phone number or contact form, and support hours.
- [ ] **14. Brand & legal-name consistency:** Consistent store brand and registered business/DBA name across homepage, footer copyright, Contact, About, Terms, Privacy, and Merchant Center settings.
- [ ] **15. Substantive About page:** An authentic About page explaining who operates the store, what you make or curate, and how orders are fulfilled.

### E. Content Hygiene & Anti-Deception Checks
- [ ] **16. Zero template placeholder text:** Zero `Lorem ipsum`, `"Example product"`, `"Add your store description here"`, or leftover Shopify/WooCommerce theme demo sections anywhere on live pages.
- [ ] **17. No unsubstantiated claims:** Remove prohibited superlatives or medical/financial guarantees (`"miracle"`, `"cures"`, `"clinically proven"` without verifiable substantiation, `"100% guaranteed results"`).
- [ ] **18. Zero synthetic urgency:** Remove fake randomized `"37 people are viewing this right now"` widgets, resetting countdown timers, and fabricated `"Sarah from Austin just bought..."` pop-ups.

---

## Related Open-Source Resources by ShipBastion

- **[CartVerdict](https://cartverdict.shipbastion.com)** — Free 18-point GMC Misrepresentation Pre-Audit & [`500x500px` Product Image Checker](https://cartverdict.shipbastion.com/tools/image-500-check)
- **[CartVerdict GMC Guides](https://cartverdict.shipbastion.com/guides)** — [2027 `500x500px` Image Rule Breakdown](https://cartverdict.shipbastion.com/guides/google-merchant-center-500x500-image-rule-2027) · [Fix Shopify GMC Misrepresentation](https://cartverdict.shipbastion.com/guides/fix-google-merchant-center-misrepresentation-shopify)
- **[ShipBastion](https://shipbastion.com)** — Passive pre-launch web security, DMARC/SPF/DKIM & AI search (`/llms.txt`) audits for SaaS & e-commerce sites
- **[`shipbastion/vibe-coded-launch-checklist`](https://github.com/shipbastion/vibe-coded-launch-checklist)** — MIT security, headers, DMARC & `/llms.txt` pre-launch checklist
- **[`shipbastion/indie-saas-security-dataset`](https://github.com/shipbastion/indie-saas-security-dataset)** — Open CC BY 4.0 N=100 empirical web security, DMARC & AI search dataset

---

## Disclaimer & License

- **Independent open-source software:** Published by [CartVerdict](https://cartverdict.shipbastion.com) / [ShipBastion](https://shipbastion.com). Not affiliated with or endorsed by Google, Shopify, or WooCommerce. No checklist or audit tool can guarantee Google Merchant Center approval or reinstatement; Google makes all policy decisions.
- **License:** [MIT License](./LICENSE) © 2026 CartVerdict / ShipBastion.
