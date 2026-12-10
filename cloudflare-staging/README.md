# Cloudflare hosting migration preparation
These files are intentionally outside the live deployment root. Do not deploy or change DNS during Rust/WASM observation.
## Staging
Inventory all tracked public assets, routes, Vercel functions and rewrites. Build an explicit static asset directory excluding repository metadata, private files and infrastructure. Copy _headers and _redirects into that output only after review. Test on a separate Cloudflare staging hostname. Preserve the existing API backend; configure explicit API routing in staging with administrator authorization and same-origin behavior.
Cloudflare Pages static headers and redirects do not automatically apply to Worker-generated responses. If using Workers Static Assets, verify support and enforce equivalent headers in Worker responses as needed. Confirm route precedence and trailing slash behavior.
## Acceptance
Compare all public routes, canonical URLs, sitemap, assets, verification preview, PDF rendering, CSP, cache headers, admin login and API behavior. Test anonymous admin denial and document token handling. Verify no private records are cached. Compare latency and error rates.
## Cutover and rollback
Require explicit approval after D1 validation. Record current DNS and Worker routes, deployment IDs and Vercel configuration. Keep Vercel available until acceptance. Change only the necessary routing, monitor, and restore previous routing if acceptance fails. Do not disable Cloudflare security or change storage during hosting cutover.
