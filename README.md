# DeiX-Site

DeiX public website, API and Supabase migrations. The site is prepared for **Cloudflare Pages**: static content is in `web/public/`, Pages Functions are in `web/functions/`, and the existing API handlers are adapted from the Vercel request/response interface.

## Cloudflare Pages deployment

Create a Pages project from this repository with:

- **Root directory:** `web`
- **Build command:** none
- **Build output directory:** `public`
- **Compatibility date/flags:** supplied by `web/wrangler.toml`

`web/wrangler.toml` configures Pages Functions, Node.js compatibility and DNS-over-HTTPS for email-domain validation. Add the required production secrets in the Cloudflare dashboard under **Workers & Pages → deix-site → Settings → Variables and Secrets**; see [`web/README.md`](web/README.md) for the complete list and setup guide. Do not commit secrets.

For a local API/UI check, run `cd web && npm test`. To test the Pages runtime locally, install Wrangler and run `wrangler pages dev public` from `web/`.

See [`web/README.md`](web/README.md) for website behavior and [`docs/DEVAUTH.md`](docs/DEVAUTH.md) for the Supabase-backed device authorization flow.
