# Techora — Mobile & Computer Accessories Store

Techora is a database-backed ecommerce application for technology accessories in Pakistan. It combines a responsive storefront with an operations dashboard for catalog, prices, stock, orders, promotions, reporting and audit history.

The storefront and dashboard use the same PostgreSQL database. Demo records are marked separately and excluded from default sales reports.

## Technology stack

| Area                   | Installed technology                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| Application            | Next.js 16 App Router, React 19, strict TypeScript                                              |
| Database               | PostgreSQL; Prisma 7.10.1 with `@prisma/adapter-pg` and `pg`                                    |
| Local database option  | PGlite PostgreSQL engine with a loopback socket, persisted under `.local/postgres`              |
| Authentication         | Better Auth with official Prisma adapter; bcryptjs hashing at cost 12                           |
| UI                     | Tailwind CSS 4, shadcn-style local components using Radix Slot/Dialog, CVA, self-hosted Manrope |
| Interaction            | Motion, Lucide icons, Sonner notifications                                                      |
| Reports and validation | Recharts, pdf-lib, Zod, Sharp image validation/re-encoding                                      |
| Tests                  | Vitest, Playwright, ESLint, TypeScript and Next production build                                |

`package-lock.json` records exact installed versions. No external payment processor, mail provider or hosted identity service is required for local COD workflows.

## Storefront features

- Database-backed catalog, category navigation, product galleries, search, filters, sorting and pagination.
- Persistent authenticated cart, quantities/removal, wishlist, offers and recommendations.
- Cash on Delivery checkout with server-recomputed prices, shipping, coupons and transactional stock deduction.
- Own-order history, fulfillment timeline, invoice printing and cancellation within permitted states.
- Profile, saved addresses, product reviews and newsletter subscriptions.
- Username or email sign-in; mandatory password rotation for newly provisioned or reset accounts.
- Responsive navigation, dismissible overlays, keyboard controls and reduced-motion behavior.

## Admin features

| Area            | Functionality                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------ |
| Catalog         | Create, edit, publish, hide, duplicate and archive products; variants, categories, brands and validated images     |
| Prices          | Variant prices, scheduled changes, bulk discounts and price history                                                |
| Inventory       | Stock/threshold updates, adjustment reasons, movement history and inventory CSV/PDF                                |
| Orders          | Fulfillment transitions, shipment tracking, stock restoration, confirmed COD collection/refund records             |
| Promotions      | Scheduled deals, coupons, eligibility, minimum amounts and usage limits                                            |
| Reports         | Sales totals, daily chart, order status, product/category/brand performance, customer insights and sales downloads |
| Store content   | Announcement, hero, categories/sections, policies, campaign pages and scheduled banners                            |
| Administrator | View the sole account and open its account settings |
| Audit           | Filter by actor, action, resource, target/user and Pakistan date range; inspect non-sensitive change details       |


## User roles and demo access

| Access | What you can do |
| --- | --- |
| Guest | Browse the catalog, campaigns and store policies. |
| Administrator (`ADMIN`) | Sign in at `/account`, manage the store at `/admin` and exercise authenticated storefront flows. |

The database permits a single administrator. Public registration and staff creation are disabled. This checkout has no separate customer or staff login.

For a private demo, set `DEMO_MODE=true` in an ignored `.env` on a dedicated local database. Set `DEV_ADMIN_USERNAME`, `DEV_ADMIN_EMAIL` and `DEV_ADMIN_PASSWORD` privately, using a demo-only identity and a unique password. Follow either database workflow below to load demo records and provision the administrator. Sign in at `/account` and complete the required first-login password change. Re-running the bootstrap preserves an existing administrator's password and rotation state.

Production ignores `DEV_ADMIN_*`. Optional production provisioning requires `ALLOW_DEFAULT_ADMIN_PROVISIONING=true` and private `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` values. Disable provisioning after setup.

## Installation — Windows PowerShell

### Prerequisites

- Node.js 22.12+ and npm (local verification uses Node 26.13).
- PowerShell 7+ for the masked password prompt in the optional owner CLI example (verified with PowerShell 7.6).
- PostgreSQL for the standard workflow, or the embedded development option below.
- Write access to the checkout and local upload/data directories.
- A browser; Playwright installs its own Chromium for automated tests.

Run commands from the project root. The Node launcher in `scripts/run.mjs` avoids Windows shell failures when the directory contains spaces or an ampersand.

### Standard PostgreSQL workflow

```powershell
npm ci
Copy-Item .env.example .env # Fresh setup only
# Edit .env: set DATABASE_URL, APP_URL, and a unique SESSION_SECRET.
# Create an empty database if needed:
psql -U postgres -c 'CREATE DATABASE techora;'
npm run db:generate
npm run db:migrate
# Development/demo databases only:
npm run db:seed
npm run admin:seed
npm run dev
```

Set DATABASE_URL privately to the connection string for the PostgreSQL database and generate a unique SESSION_SECRET with the command below.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the result in `.env`; never commit it. Configure the optional owner password privately before `admin:seed`. The demo seed creates demo products/orders and invokes the owner bootstrap when configured. Do not run the demo seed on a production database.

Open [storefront](http://localhost:3000), [sign-in](http://localhost:3000/account), then [admin](http://localhost:3000/admin). The administrator is routed to the admin dashboard after login.

### Embedded PostgreSQL alternative (local development)

PGlite runs a real PostgreSQL engine compiled to WebAssembly. Its socket binds only `127.0.0.1:5433`, permits one connection and is not an authenticated production database service. Keep it local.

Run npm ci from a fresh checkout, then start the database in the first terminal.

```powershell
npm run db:local
```

Terminal two, from a fresh checkout **without an existing `.env`**:

```powershell
npm run db:local:setup
# This creates a private .env with a random secret and applies migrations.
npm run db:generate
# Add DEV_ADMIN_USERNAME, DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD privately.
npm run db:seed
npm run admin:seed
npm run dev
```

For an existing local environment file, confirm privately that DATABASE_URL points to the PGlite socket at 127.0.0.1:5433. The setup script preserves an existing environment file.

### Production build / local production preview

Stop the development server first, keep the database running, then:

```powershell
npm run build
npm run start
```

Production requires a full PostgreSQL service, HTTPS, private secrets, durable upload storage, backups and an identity recovery/mail plan. `npm run db:migrate` deploys checked-in migrations. Back up existing data before applying migrations. The single-admin migration removes other user accounts from legacy databases after validating the expected administrator. Orders and reviews remain with their user references cleared where applicable. Review [SECURITY.md](docs/SECURITY.md) and [FEATURES.md](docs/FEATURES.md) before launch.

### Separate owner CLI

On a migrated database with no user accounts, this CLI can create the sole administrator as an alternative to the bootstrap seed. Enter the password at the masked PowerShell prompt.

```powershell
$env:ADMIN_EMAIL = 'owner@example.invalid'
$env:ADMIN_NAME = 'Store owner'
$env:ADMIN_PASSWORD = Read-Host 'Unique owner password (at least 14 characters)' -MaskInput
npm run admin:create
Remove-Item Env:ADMIN_PASSWORD
```

The default bootstrap uses `admin:seed`; the separate CLI uses `admin:create`. Neither prints the password.

## Environment variables

Copy `.env.example` to `.env` and keep all real values private. Never prefix secrets with `NEXT_PUBLIC_`.

| Variable                           | Purpose                                                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                     | Required PostgreSQL connection string; local socket uses port 5433                                   |
| `SESSION_SECRET`                   | Required unique random authentication secret, at least 32 characters                                 |
| `APP_URL`                          | Canonical application origin; local default `http://localhost:3000`; also used for origin validation |
| `DEMO_MODE`                        | Marks bootstrap accounts and demo-mode orders as demo; use `true` for the local automated-test database      |
| `DEV_ADMIN_USERNAME`               | Optional local bootstrap username, normally `administrator`                                          |
| `DEV_ADMIN_EMAIL`                  | Optional local bootstrap email; otherwise derived from the username                                  |
| `DEV_ADMIN_PASSWORD`               | Private local initial password; no public default is embedded in source                              |
| `ALLOW_DEFAULT_ADMIN_PROVISIONING` | Defaults to false; explicit opt-in for environment-provided production owner provisioning            |
| `ADMIN_USERNAME`                   | Explicit username for opted-in production bootstrap                                                  |
| `ADMIN_EMAIL`                      | Production bootstrap email or separate owner CLI email                                               |
| `ADMIN_PASSWORD`                   | Unique production bootstrap password or separate owner CLI password                                  |
| `ADMIN_NAME`                       | Optional display name for the separate owner CLI                                                     |

Next.js manages `NODE_ENV` for dev/build/start. Do not put a production secret in documentation, browser code, screenshots or a committed credentials file. `.env`, `.env.local`, `.local`, `.next` and test artifacts are ignored.


## Sales reporting guide

Open `/admin/reports` as the administrator. Production records are the default; explicitly select demo data to inspect seeded/test history.

| Report              | How to generate it                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Daily               | Choose Today, or set From and To to the same date                                                                                     |
| Weekly              | Choose Week for a rolling range, or enter exact week start/end dates                                                                  |
| Monthly             | Choose Month for a rolling range, or enter calendar month boundaries                                                                  |
| Custom              | Set From/To and Apply range; date boundaries use Asia/Karachi                                                                         |
| Product performance | Use the report's product, category and brand performance sections for the selected period                                             |
| Inventory           | Open Inventory for stock/movements; export `/admin/inventory/export?format=csv` or `?format=pdf` with an inventory-authorized account |
| PDF                 | Click Export PDF on the sales report; a real PDF attachment is generated                                                              |
| CSV                 | Click Export CSV; totals and report records are downloaded as CSV                                                                     |

Charts use daily buckets even for long date ranges. Week/Month presets are rolling ranges, not fixed calendar periods. Product performance is part of the sales report; it does not have an independent product-report export template. Inventory downloads are separate from sales downloads.

Money is stored as integer paisa and formatted as PKR. Net merchandise sales exclude shipping, reverse cancelled/returned merchandise appropriately, and account for recorded refunds without subtracting returned merchandise twice. This is an order-date operational report, not a complete cash-basis accounting ledger. Historical purchased item prices remain immutable after catalog changes. See [reporting tests and limitations](docs/VALIDATION.md).

## Architecture

Next.js App Router serves the storefront and admin dashboard. Server Actions handle commerce and management mutations. Route handlers expose Better Auth, uploads and report downloads. Better Auth stores sessions and credentials through Prisma. PostgreSQL also stores catalog, inventory, orders, content and audit data. Images uploaded through the admin dashboard are stored in `.local/uploads` and served through `/media/[name]`.

### Project structure

```text
src/
  app/
    account/                 Customer account, password rotation, wishlist and order details
    admin/
      users/                 Single administrator account overview
      audit/                 Filtered administrative activity
      products/, pricing/    Catalog editors and price operations
      reports/               Sales dashboard and downloads
      inventory/export/      Inventory CSV/PDF
      [section]/             Existing orders, stock, customers, promotions and content screens
      operations.ts          Other protected management actions
    actions.ts               Authentication and existing commerce actions
    api/auth/[...all]/       Better Auth HTTP endpoints
    redesign.css             Shared storefront/admin design tokens and styles
    management.css           User/staff/audit layouts and confirmation dialogs
  components/                Shared forms, controlled navigation, tables and shadcn-style primitives
  lib/                       Prisma, authentication, permissions, account policy, reports and money rules
prisma/
  schema.prisma              Business, identity, staff, reset issuance and audit models
  migrations/                Versioned SQL migrations
  seed.ts                    Demo catalog/orders and optional local owner provisioning
scripts/                     Shell-safe launchers, owner CLIs and local database helpers
tests/unit/                  Money, reporting, bootstrap and account-policy tests
tests/e2e/                   Single-admin browser tests and legacy specs
public/images/               Optimized generated photographic demo concepts
docs/                        Validation, security, feature status and asset notes
.local/                      Ignored local database, uploads and temporary verification helpers
```

## Testing

Use a dedicated, migrated and seeded development database with `DEMO_MODE=true` for browser tests. The credential rotation test reads private demo bootstrap configuration. Keep the database running and use a local server on port 3000.

```powershell
npm run typecheck
npm run lint
npm test
npm run build
# In another terminal, keep the database and final production preview running:
npm run start
# One-time browser installation, then browser regression tests:
npx playwright install chromium
npm run test:e2e
npm audit --omit=dev
```

Do not run a Next build while browser tests use that same `.next` directory. Stop an existing server before rebuilding. Browser tests expect `http://localhost:3000`, one worker and a migrated/seeded database.

The active browser suite checks disabled registration, the singleton constraint and first-login password rotation. The older commerce, redesign and user-management specs are excluded by Playwright configuration.

## Security

- Bcrypt cost 12; password byte limits enforced. Secrets and stored hashes are not returned by management pages or logged in audits.
- Server-only identity fields prevent public signup/profile requests from assigning roles/status or bypassing first-login rotation.
- Database-backed role grants and current account status guard all protected operations. Block, suspend, pending, role changes and password resets revoke sessions.
- Temporary passwords are stored only as authentication hashes, expire after 24 hours and require rotation. Reset issuance records track expiry/consumption without storing the password.
- A database constraint permits one Admin account. Public sign-up is disabled.
- Account changes and their audits commit together. Audit records capture actor, action, resource, target, time and selected non-sensitive details. They are application records, not an externally tamper-proof ledger.
- Next Server Actions validate origins; upload routes additionally validate the canonical Origin. Cookies are HTTP-only, SameSite and secure in production.
- Uploads are bounded, decoded and re-encoded with Sharp; SVG uploads are rejected. Checkout uses database transactions and conditional stock changes.
- Public GitHub documentation references private environment configuration instead of publishing a working local password.

See [SECURITY.md](docs/SECURITY.md) for deployment and operational requirements.

## Troubleshooting

| Symptom                                             | Resolution                                                                                                                                    |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Cannot connect to database / connection refused     | Start PostgreSQL or `db:local`; check DATABASE_URL and the port. Embedded local database must stay running                                    |
| Missing table/column or role grant                  | Apply migrations using the correct workflow (`db:migrate` for PostgreSQL; `db:local:setup` for the embedded database), then regenerate Prisma |
| Local setup connects to the wrong database          | Setup preserves existing `.env`; inspect DATABASE_URL and correct it privately                                                                |
| SESSION_SECRET startup error                        | Replace the sample value with at least 32 random characters and restart                                                                       |
| Username/password rejected                          | Check username/email, ACTIVE status and credential expiry. Repeated attempts are rate limited       |
| Redirected to password-change page                  | Complete mandatory rotation; access/export/upload stay blocked until it succeeds                                                              |
| Forbidden admin page or download                    | Check both role grants and account status. Read access does not imply write or export access                                                  |
| Username/email already in use                       | Choose a distinct normalized username and email; existing identities are not overwritten                                                      |
| Port 3000 or 5433 occupied                          | Stop the previous local server. The test base URL expects port 3000                                                                           |
| PowerShell path contains spaces or `&`              | Use repository npm commands; they launch Node without interpolating the working path into a shell                                             |
| Browser executable missing                          | Run `npx playwright install chromium`                                                                                                         |
| Embedded socket disconnect warning                  | Keep one local database process and one test worker. Connection-reset handling does not reset persisted data                                  |
| Uploaded images missing on another host             | `.local/uploads` is local storage; configure a durable shared media solution before production                                                |

## Limitations and production requirements

Checkout supports Cash on Delivery. Planned or incomplete areas include verified email delivery and self-service recovery, MFA, mail-delivered reset links, a user-facing session manager, external immutable audit storage/retention, full PostgreSQL concurrency/load tests, payment/courier integrations, durable cloud media, universal pagination on older operations screens, weekly/monthly aggregate chart buckets, separate product/customer export templates, supplier/cost accounting, and a formal screen-reader/security review.

The included product photographs are original generated **demo concepts**, not verified manufacturer inventory images. Replace them with accurate licensed inventory photography and factual policies/specifications before launch. Generation method, prompts and output paths are in [IMAGE-ASSETS.md](docs/IMAGE-ASSETS.md).

This is a locally verified application foundation. Configure real production services, secrets, content, backups and recovery operations before accepting live customer business.

## Developer

**Created by [BakarCipher](https://www.linkedin.com/in/bakarcipher/)**
