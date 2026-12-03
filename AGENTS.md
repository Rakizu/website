<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## SPMB Canonical Contract
For all work touching `/spmb`, `/api/spmb`, `/api/cron/spmb-keepalive`, `supabase/`, or school admissions features, read [SPMB_CANONICAL_CONTRACT.md](SPMB_CANONICAL_CONTRACT.md) first and adhere strictly to its file-naming, security, RBAC, and multi-year contracts.

## CMS & Cloudinary Canonical Contract
For all work touching `/admin`, `/api/artikel`, `/api/guru`, `/api/ekskul`, `/api/fasilitas`, `/api/prestasi`, `/api/identitas`, `/api/konten`, `/api/upload`, `lib/cms/`, `lib/cloudinary/`, or `supabase/`, read [CMS_CLOUDINARY_CANONICAL_CONTRACT.md](CMS_CLOUDINARY_CANONICAL_CONTRACT.md) first and follow the 3-path backend separation (`Supabase SPMB`, `Supabase CMS`, `Cloudinary Media CDN`) and canonical Cloudinary naming rules.

## Public & Editorial Frontend Canonical Contract
For all work touching `/`, `/artikel/*`, `app/layout.tsx`, `app/globals.css`, `components/layout/`, `components/sections/`, `components/artikel/`, or `components/ui/`, read [PUBLIC_EDITORIAL_CANONICAL_CONTRACT.md](PUBLIC_EDITORIAL_CANONICAL_CONTRACT.md) first and enforce the Gate/Hero hydration contract, two-phase image-synced wave curtain, single-paper modular article shell, 60fps guardrails, and zero-orphan antislop standards.

## Domain, Subdomain 1 Pintu, & SSO Cookie Canonical Contract
For all work touching host routing (`proxy.ts`), `lib/site-urls.ts`, `lib/supabase/server.ts`, `lib/supabase/browser.ts`, `app/(publik)/layout.tsx`, `spmb.smpit-thoriquljannah.sch.id`, cross-subdomain cookies, or the SPMB Mode Persiapan release toggle, read [DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md](DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md) first and preserve the single-project SSO and route group isolation contracts.

## SPMB Express 1-Page Form, WhatsApp Redirect, Branded QR & Realtime Print Contract
For all work touching the express 1-page SPMB form (`components/spmb/SpmbWizard.tsx`), parent WhatsApp Pelayanan confirmation redirect (`buildParentWaConfirmationUrl`), dedicated `/spmb/qr` (`spmb.domain/qr`) school-logo QR generator (`lib/spmb/qr-branded.ts`), or committee realtime print ordering, batch F4 printing, and offline blank F4 kits (`app/api/spmb/panitia/print-batch/route.ts`), read [SPMB_EXPRESS_QR_PRINT_CANONICAL_CONTRACT.md](SPMB_EXPRESS_QR_PRINT_CANONICAL_CONTRACT.md) first.
