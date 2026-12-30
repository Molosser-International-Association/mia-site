# MIA public site

The public website for the **Molosser International Association**, served at
[molosserinternational.org](https://molosserinternational.org).
Built with [Eleventy](https://www.11ty.dev/) as a static site and hosted on Cloudflare.
The registry portal (accounts, registrations, search) is a separate Django app at
`registry.molosserinternational.org`.

## Run it locally

Requires Node 22 (`nvm use` reads `.nvmrc`).

```sh
npm install
npm start        # dev server at http://localhost:8080, reloads on save
npm run build    # writes the site to _site/
```

## Where things live

| Path | What it is |
| --- | --- |
| `src/_data/site.json` | **Family decisions in one place:** name, founding year, emails, fees, rules (pass score, generations), nav, portal link |
| `src/_data/breeds.json` | Breeds shown on Home and Breeds: name, blurb, photo |
| `src/_data/events.json` | Confirmation events (example dates for now) |
| `src/breeds/*.md` | One Markdown file per breed standard |
| `drafts/code-of-ethics.md` | Code of Ethics draft, off the site for now (not built) |
| `src/*/index.njk` | The other pages |
| `src/_includes/layouts/` | `base` (every page), `page` (dark title band), `breed` (standard pages) |
| `src/_includes/partials/` | Header and footer |
| `src/assets/css/site.css` | All styles; colors and fonts are variables at the top |
| `src/assets/img/` | Logo (emblem for the header, full seal for About/Contact), favicons, breed photos |
| `src/_headers` | Response headers for Cloudflare (security headers, `noindex` while in testing) |

## Editing content

- **A fee, email or rule changed:** edit `src/_data/site.json`.
- **Phone or mailing address:** fill in `phone` or `address` in `src/_data/site.json`. Each stays hidden on the Contact page while it is empty.
- **Add a breed:** add an entry to `src/_data/breeds.json`, a photo in `src/assets/img/breeds/`, and a `src/breeds/<slug>.md` file.
- **Bracketed text like `[FEE]`** is a placeholder still waiting on a family decision. Search the repo for `[` before launch.

## Before launch

- Replace all breed photos with MIA's own dogs (current ones are stand-ins).
- Set `"noindex": false` in `site.json` and remove the `X-Robots-Tag` line from `src/_headers`.
- Consider self-hosting the two Google Fonts so the security policy can stay strict.

## Deploys

The site runs as a Cloudflare Worker serving static assets (`wrangler.jsonc`).

- **Pull requests:** GitHub Actions runs the `build` job as a required check.
- **Merge to `main`:** the `deploy` job builds and runs `wrangler deploy`, in the
  `production` GitHub environment.
- **Secrets** (in the `production` environment, never in the repo):
  `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit, this account only) and `CLOUDFLARE_ACCOUNT_ID`.
- **Manual deploy** from your machine, if ever needed: `npx wrangler login`, then `npm run deploy`.

## Contact form

`worker/index.js` runs only for `/api/*`; every other URL is a static page.
`POST /api/contact` checks Cloudflare Turnstile, validates the fields and emails the message
to the MIA inbox. Nothing is stored.

- **Turnstile site key** (public): `turnstileSiteKey` in `src/_data/site.json`.
- **Worker secrets** (Cloudflare dashboard, kept across deploys): `TURNSTILE_SECRET` and `CONTACT_TO`.
- `CONTACT_TO` must be a verified destination address in Email Routing.
- If the form lands on `/contact/error/`, the Worker's logs say why.
- "Request a spot" links use `/contact/?event=YYYY-MM-DD` to pre-select an event.
