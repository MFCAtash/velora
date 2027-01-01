<div align="center">

<img loading="eager" fetchpriority="high" decoding="async" src="docs/covers/velora-home-showcase.webp" alt="VELORA Persian-first home page on desktop and mobile" width="100%">

# VELORA

### Cars, chosen with confidence

**A full-stack, bilingual automotive catalog and commerce platform,<br>engineered as a modular system from the database to the user interface.**

`.NET 10` · `React 19` · `TypeScript 5.9` · `PostgreSQL 17` · `Redis` · `Docker` · `Terraform / AWS` · `OpenTelemetry`

**[English](#en) · [Persian version](#fa) · [License](LICENSE)**

</div>

---

<a id="en"></a>

## Contents

1. [Introduction](#en-1)
2. [Audience and requirements](#en-2)
3. [Visual showcase](#en-3)
4. [Technology stack](#en-4)
5. [Features and capabilities](#en-5)
6. [Software engineering and architecture](#en-6)
7. [Security](#en-7)
8. [Testing and quality](#en-8)
9. [DevOps and monitoring](#en-9)
10. [Documentation](#en-10)
11. [Getting started](#en-11)
12. [Project status](#en-12)
13. [Closing words, slogan and license](#en-13)

---

<a id="en-1"></a>

## 1. Introduction

<div align="center">

<img loading="eager" fetchpriority="high" decoding="async" src="docs/covers/velora-home-showcase.webp" alt="VELORA Persian-first home page on desktop and mobile" width="100%">

</div>

**VELORA turns buying a car from a leap of faith into an informed decision.**

It is a premium automotive platform where every price, specification and image is treated as a claim that needs a source. Verified facts stay separate from indicative reference prices, and missing data is shown as missing instead of being invented.

The platform serves the whole journey. Visitors discover and compare cars, build a personal garage and send purchase requests. Sellers submit vehicles through a guided flow. Staff manage content, sales and moderation from role-gated consoles.

Behind the elegant interface is a complete engineering system: a **modular .NET backend**, a **React frontend** prerendered in two languages, reliable messaging, layered security, infrastructure as code, monitoring, automated tests and thorough documentation.

### Design principles

| Principle | What it means in practice |
|---|---|
| **Truth over decoration** | Evidence, source and date accompany material claims |
| **Bilingual by design** | Persian (RTL) and English (LTR) are structurally equal |
| **Luxury through restraint** | Curated palettes, refined typography, calm motion |
| **Accessible by default** | Keyboard support, visible focus, contrast-aware themes |
| **Observable operations** | Health checks, metrics, traces, alerts and runbooks |

---

<a id="en-2"></a>

## 2. Audience and requirements

The product maps the real questions of each audience to concrete capabilities.

| Audience | Need | VELORA's answer |
|---|---|---|
| Buyer | “Can I trust this information?” | Provenance states and verified versus reference prices |
| Buyer | “Which car fits me?” | Search, filters, comparison and decision tools |
| Returning visitor | “Let me continue where I left off.” | Garage, favorites, saved searches, alerts and drafts |
| Seller | “Make listing my car easy.” | Guided form, smart paste, photo ordering and review status |
| Staff | “Give us one safe workspace.” | Admin console, CRM, content workflow and audit trail |
| Operator | “Tell me when something breaks.” | Health checks, dashboards, alerts and recovery tooling |

**Non-functional requirements:** security aligned with OWASP ASVS L2, accessibility, RTL/LTR parity, bilingual SEO, performance budgets and maintainability.

---

<a id="en-3"></a>

## 3. Visual showcase

All covers are captured from the running interface, using sample data, on desktop and mobile.

### Every page (29 covers)

<table>
<tr>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/01-home.webp" alt="VELORA" width="100%"><br><sub>VELORA</sub></td>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/02-catalog.webp" alt="Every brand at a glance" width="100%"><br><sub>Every brand at a glance</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/03-vehicle-detail.webp" alt="Vehicle dossier" width="100%"><br><sub>Vehicle dossier</sub></td>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/04-listing-detail.webp" alt="Listing detail" width="100%"><br><sub>Listing detail</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/05-compare.webp" alt="Compare vehicles" width="100%"><br><sub>Compare vehicles</sub></td>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/06-favorites.webp" alt="Favorites & saved cars" width="100%"><br><sub>Favorites & saved cars</sub></td>
</tr>
</table>

<details>
<summary><b>Show all covers</b></summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/07-garage.webp" alt="Garage + Collections" width="100%"><br><sub>Garage + Collections</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/08-alerts.webp" alt="Alerts + Rules + Notifications" width="100%"><br><sub>Alerts + Rules + Notifications</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/09-orders.webp" alt="Order & delivery tracking" width="100%"><br><sub>Order & delivery tracking</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/10-account.webp" alt="Account settings" width="100%"><br><sub>Account settings</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/11-payments.webp" alt="Payment tracking" width="100%"><br><sub>Payment tracking</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/12-admin.webp" alt="Admin console" width="100%"><br><sub>Admin console</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/13-crm.webp" alt="CRM sales pipeline" width="100%"><br><sub>CRM sales pipeline</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/14-sales.webp" alt="Sales + quotes" width="100%"><br><sub>Sales + quotes</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/15-sell.webp" alt="Sell your car" width="100%"><br><sub>Sell your car</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/16-articles.webp" alt="Articles & guides" width="100%"><br><sub>Articles & guides</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/17-article-reader.webp" alt="Editorial reader" width="100%"><br><sub>Editorial reader</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/18-offline.webp" alt="Offline content pack" width="100%"><br><sub>Offline content pack</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/19-about.webp" alt="Cars, backed by evidence you can act on" width="100%"><br><sub>Cars, backed by evidence you can act on</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/20-styleguide.webp" alt="Luminous brand components" width="100%"><br><sub>Luminous brand components</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/21-cart.webp" alt="Cart" width="100%"><br><sub>Cart</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/22-checkout.webp" alt="Checkout & purchase request" width="100%"><br><sub>Checkout & purchase request</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/23-login.webp" alt="Sign in" width="100%"><br><sub>Sign in</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/24-register.webp" alt="Create an account" width="100%"><br><sub>Create an account</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/25-verify-email.webp" alt="Verify email" width="100%"><br><sub>Verify email</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/26-forgot-password.webp" alt="Reset password" width="100%"><br><sub>Reset password</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/27-reset-password.webp" alt="Choose a new password" width="100%"><br><sub>Choose a new password</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/28-mfa.webp" alt="Two-factor verification" width="100%"><br><sub>Two-factor verification</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/29-not-found.webp" alt="Page not found" width="100%"><br><sub>Page not found</sub></td>
</tr>
</table>

</details>

### All 42 themes

![themes](docs/covers/gallery/themes-overview-1.webp)

<details>
<summary><b>Show all themes</b></summary>

<table>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/01-obsidian.webp" alt="Obsidian Gold" width="100%"><br><sub>Obsidian Gold</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/02-sapphire.webp" alt="Midnight Sapphire" width="100%"><br><sub>Midnight Sapphire</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/03-rosso.webp" alt="Rosso Corsa" width="100%"><br><sub>Rosso Corsa</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/04-emerald.webp" alt="Emerald Noir" width="100%"><br><sub>Emerald Noir</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/05-bronze.webp" alt="Desert Bronze" width="100%"><br><sub>Desert Bronze</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/06-amethyst.webp" alt="Amethyst Night" width="100%"><br><sub>Amethyst Night</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/07-monaco.webp" alt="Monaco Navy" width="100%"><br><sub>Monaco Navy</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/08-carbon.webp" alt="Carbon Lime" width="100%"><br><sub>Carbon Lime</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/09-bordeaux.webp" alt="Bordeaux Velvet" width="100%"><br><sub>Bordeaux Velvet</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/10-teal.webp" alt="Ocean Teal" width="100%"><br><sub>Ocean Teal</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/11-aurora.webp" alt="Obsidian Aurora" width="100%"><br><sub>Obsidian Aurora</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/12-nebula.webp" alt="Nebula Violet" width="100%"><br><sub>Nebula Violet</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/13-voltage.webp" alt="Voltage Cyan" width="100%"><br><sub>Voltage Cyan</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/14-ember.webp" alt="Crimson Ember" width="100%"><br><sub>Crimson Ember</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/15-solar.webp" alt="Solar Amber" width="100%"><br><sub>Solar Amber</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/16-magenta.webp" alt="Neon Magenta" width="100%"><br><sub>Neon Magenta</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/17-indigo.webp" alt="Electric Indigo" width="100%"><br><sub>Electric Indigo</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/18-copper.webp" alt="Copper Sunset" width="100%"><br><sub>Copper Sunset</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/19-holo.webp" alt="Holo Prism" width="100%"><br><sub>Holo Prism</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/20-solaris.webp" alt="Solaris Amber" width="100%"><br><sub>Solaris Amber</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/21-abyss.webp" alt="Abyss Teal" width="100%"><br><sub>Abyss Teal</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/22-titanium.webp" alt="Frost Titanium" width="100%"><br><sub>Frost Titanium</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/23-velvet.webp" alt="Velvet Rouge" width="100%"><br><sub>Velvet Rouge</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/24-liquid-chrome.webp" alt="Liquid Chrome" width="100%"><br><sub>Liquid Chrome</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/25-prism-refract.webp" alt="Prism Refract" width="100%"><br><sub>Prism Refract</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/26-sakura-noir.webp" alt="Sakura Noir" width="100%"><br><sub>Sakura Noir</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/27-ocean-abyss.webp" alt="Ocean Abyss" width="100%"><br><sub>Ocean Abyss</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/28-volcanic-ash.webp" alt="Volcanic Ash" width="100%"><br><sub>Volcanic Ash</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/29-patina-copper.webp" alt="Patina Copper" width="100%"><br><sub>Patina Copper</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/30-lunar-silver.webp" alt="Lunar Silver" width="100%"><br><sub>Lunar Silver</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/31-neon-grid.webp" alt="Neon Grid" width="100%"><br><sub>Neon Grid</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/32-royal-garnet.webp" alt="Royal Garnet" width="100%"><br><sub>Royal Garnet</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/33-celestial-gold.webp" alt="Celestial Gold" width="100%"><br><sub>Celestial Gold</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/34-pearl-daylight.webp" alt="Pearl Daylight" width="100%"><br><sub>Pearl Daylight</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/35-ivory-sand.webp" alt="Ivory Sand" width="100%"><br><sub>Ivory Sand</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/36-orosi-night.webp" alt="Orosi Night" width="100%"><br><sub>Orosi Night</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/37-zarrin-qalam.webp" alt="Zarrin Qalam" width="100%"><br><sub>Zarrin Qalam</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/38-abnus-silver.webp" alt="Abnus Silver" width="100%"><br><sub>Abnus Silver</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/39-anar-yalda.webp" alt="Anar Yalda" width="100%"><br><sub>Anar Yalda</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/40-mah-kavir.webp" alt="Mah Kavir" width="100%"><br><sub>Mah Kavir</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/41-sahar-baran.webp" alt="Sahar Baran" width="100%"><br><sub>Sahar Baran</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/42-firouzeh-dawn.webp" alt="Firouzeh Dawn" width="100%"><br><sub>Firouzeh Dawn</sub></td>
</tr>
</table>

</details>

---

<a id="en-4"></a>

## 4. Technology stack

### Programming and markup languages

| Language | Used for |
|---|---|
| C# | Backend, domain logic and .NET tests |
| TypeScript / TSX | Frontend application |
| JavaScript (Node.js ESM) | Build, quality, security and data tooling |
| SQL | Database schema, extensions and search |
| CSS and HTML | Design system and markup |
| HCL | Terraform infrastructure |
| PowerShell | Local development scripts on Windows |
| YAML and JSON | CI/CD, containers and configuration |

### Backend

| Category | Technologies |
|---|---|
| Runtime and framework | .NET 10, ASP.NET Core Minimal APIs, OpenAPI |
| Data access | Entity Framework Core 10, Npgsql |
| Validation | FluentValidation |
| Background jobs | Hangfire with PostgreSQL storage |
| Security | ASP.NET Core Data Protection, Argon2 (Konscious) |
| Media processing | SkiaSharp |
| Object storage and cache | AWS SDK for S3, StackExchange.Redis |
| Logging and telemetry | Serilog, OpenTelemetry |

### Data and storage

| Category | Technologies |
|---|---|
| Database | PostgreSQL 17 with `pg_trgm`, full-text search, `unaccent`, `citext`, `pgcrypto` |
| Cache | Redis 7 |
| Object storage | Amazon S3; MinIO for local development |

### Frontend

| Category | Technologies |
|---|---|
| Core | React 19, TypeScript 5.9, React Router 7 |
| Build and rendering | Vite 7, SSR and static prerendering |
| Mocking | Mock Service Worker (MSW) |
| Component workshop | Storybook with accessibility and docs add-ons |
| Features | Service Worker and PWA, `qrcode-generator` |
| Assets | Sharp; self-hosted Amiri, Cormorant Garamond and DM Sans |
| Code quality | ESLint, typescript-eslint, Stylelint |

### Testing

| Category | Technologies |
|---|---|
| .NET | xUnit, NetArchTest, ASP.NET Core testing host, Testcontainers, EF Core InMemory, Coverlet |
| Browser | Playwright, axe-core |
| Tooling | Node.js test runner, Ajv schema validation |
| Performance | k6, Lighthouse CI |

### DevOps, cloud and monitoring

| Category | Technologies |
|---|---|
| Packages and workspace | pnpm workspaces, NuGet central package management |
| Containers | Docker, Docker Compose, nginx |
| CI/CD | GitHub Actions, OIDC, SBOM and provenance attestations |
| Infrastructure as code | Terraform |
| AWS services | VPC, ECS Fargate, ECR, ALB, WAF, RDS, ElastiCache, EFS, S3, CloudFront, KMS, Secrets Manager |
| Monitoring | OpenTelemetry Collector, Prometheus, Grafana, Alertmanager, Blackbox Exporter, Amazon Managed Prometheus, SNS |
| Local email | Mailpit |

---

<a id="en-5"></a>

## 5. Features and capabilities

### 5.1 Catalog and discovery
- Vehicle dossiers with specifications, trims, media and price status.
- Publish gates that keep archived records out of public pages.
- Persian-aware search combining full-text and trigram ranking.
- Suggestions, similar vehicles, removable filter chips and shareable URL state.
- Command palette (Ctrl/Cmd+K) and optional voice search.

### 5.2 Comparison and decision tools
- Side-by-side comparison with differences, best values and missing-data markers.
- Shareable comparison links and QR codes.
- Feature-flagged TCO explorer, weighted guide, trim finder, reverse budget and evidence passport.
- Privacy-preserving market pulse with small-sample suppression.

### 5.3 Personal space
- Favorites, garage, collections and notes.
- Saved searches, alert rules and a notification inbox.

### 5.4 Commerce and sales
- Cart, purchase requests and quotations.
- Order, delivery and payment-status tracking with receipt upload.
- CRM pipeline with lead stages and quote creation.

### 5.5 Seller journey
- Guided submission with smart paste and photo ordering.
- Private photo processing with WebP conversion and location-metadata removal.
- Staff review queue with mandatory rejection reasons and owner notifications.

### 5.6 Content and administration
- Draft, review, schedule, publish and archive workflow.
- Revision comparison and restore.
- Media upload with quarantine, feature-flag management and audit trail.

### 5.7 Identity and privacy
- Registration, email verification, sign-in and password recovery.
- TOTP two-factor authentication with recovery codes.
- Session management and a Privacy Center.

### 5.8 User interface and experience
- 42 themes (37 dark, 5 light) and a Theme Studio with live contrast checks.
- Responsive layouts with full RTL and LTR support.
- Keyboard navigation, focus management and reduced-motion support.
- Installable PWA, offline article pack and print-ready sheets.
- Bilingual SEO: prerendered pages, canonical and `hreflang` tags, JSON-LD and sitemap.

---

<a id="en-6"></a>

## 6. Software engineering and architecture

VELORA is a true full-stack product: interface, API, data, infrastructure and operations are designed as one system.

### 6.1 Strong, modular backend
- Six business modules, each with its own layers, database schema and migrations.
- Modules communicate through contracts and integration events, never through each other's tables.
- Outbox and inbox messaging with retries, backoff and dead-letter handling.
- Idempotency keys and ETag concurrency protect against duplicate and conflicting writes.

### 6.2 Distinctive frontend
- Component-based React with strict typing and route-level code splitting.
- Server-side rendering and prerendering in both languages.
- A token-based design system, not a single skin.
- Contract-mirrored mocks, so the interface can be developed without a backend.

### 6.3 Clean and principled code
- **Separation of concerns:** domain rules are isolated from infrastructure.
- **Controlled dependencies:** architecture tests reject invalid dependency directions.
- **Type safety:** nullable reference types in C# and strict TypeScript.
- **Consistency:** shared editor rules, linters and central package versions.
- **Recorded decisions:** Architecture Decision Records explain the reasoning.

### 6.4 Modular monolith

The backend is a modular monolith with six business modules and shared building blocks:

```text
src/
├─ BuildingBlocks/          Domain / Application / Infrastructure / Contracts
├─ Modules/
│  ├─ Catalog/              Vehicles, trims, media, search, compare/decision, market pulse, SEO
│  ├─ Commerce/             Listings, cart, sales, orders, payments, CRM, seller submissions
│  ├─ Content/              Articles, revisions, translations, publications, offline pack
│  ├─ Identity/             Accounts, sessions, MFA, email outbox, privacy/data controls
│  ├─ Inventory/            Inventory records and availability
│  └─ Platform/             Feature flags, form drafts, outbox operations, audit/media helpers
├─ Host/Velora.Api/         Composition root, minimal API endpoints, health/OpenAPI wiring
└─ Clients/web/             React + Vite + MSW client, SSR/prerender scripts, quality tests
tests/                      Unit, Architecture, Integration
data/                       Intake schema/templates, brand/model/seed data
tools/                      Quality/security/deploy/release/db/perf/covers/link tools
docs/                       ADRs, brand, security, operations, roadmap, quality reports
infra/terraform/            AWS infrastructure as code, bootstrap and environment tfvars
docker/ + compose.yaml      Local/staging stack, nginx, initdb
```

Dependency rules enforced on every build by `NetArchTest`:

- `Domain → ∅`, `Application → Domain`, `Infrastructure → Application`, `Api → Application`.
- Each module owns its schema and migrations; the shared outbox/inbox/idempotency/audit tables live in the `infra` schema.
- Cross-module communication goes through `Contracts` and integration events; no direct queries into another module’s schema.
- Domain ownership is recorded in [ADR-006](docs/adr/ADR-006-domain-ownership.md), module boundaries in [ADR-013](docs/adr/ADR-013-modular-monolith.md), and the shared outbox in [ADR-017](docs/adr/ADR-017-centralized-outbox.md).

### 6.5 Data and messaging

- **Intake pipeline:** `data/vehicle-intake.template.csv` + `data/vehicle-intake.schema.json` → `pnpm data:validate` → `pnpm data:normalize` → `pnpm data:build` produces seed and MSW fixtures; image manifests capture dimensions, names and SHA-256. Full guide: [`data/README.md`](data/README.md).
- **Outbox/inbox:** transactional outbox with claim via `FOR UPDATE SKIP LOCKED`, leases, backoff, dead-letter and per-consumer unique inbox; triage runbook in [`docs/operations/runbooks/outbox-relay.md`](docs/operations/runbooks/outbox-relay.md).
- **Email:** durable `identity.email_outbox`, SMTP delivery, retries/dead-letter, `identity-email` health check, Mailpit for local verification. Details in [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- **Payments:** status tracking, receipts and proof upload are implemented; no PSP/escrow provider is integrated yet.

---

<a id="en-7"></a>

## 7. Security

- Production configuration is validated at startup (`StartupConfigurationGuard`); secrets are expected from a secret manager, never the repository ([secrets-management.md](docs/security/secrets-management.md)).
- CSRF protection, anti-IDOR ownership checks, role/permission policies, rate limiting with `Retry-After`, audit events and idempotency keys are applied on state-changing endpoints.
- Security headers, CSP-compatible external hydration payloads, no Web Storage (`lint:forbidden`), no `eval`/`innerHTML`, strict TypeScript, and static guards in CI.
- Threat model: [`docs/security/threat-model.md`](docs/security/threat-model.md); quality gates: [`docs/security/quality-gates.md`](docs/security/quality-gates.md); permissions: [`docs/security/permission-matrix.md`](docs/security/permission-matrix.md).

---

<a id="en-8"></a>

## 8. Testing and quality

The test strategy covers unit, architecture, integration, browser, accessibility, visual, performance and security checks.

The repository separates static/unit verification, database-backed integration tests, browser quality suites, and external runtime verification. The first group is runnable anywhere; the rest require PostgreSQL, Playwright browsers, Docker, or cloud credentials.

### Verified locally in this working tree

| Check | Command | Latest local result |
|---|---|---|
| Cross-tool quality/security/deploy/policy tests | `pnpm quality:test` | **144 / 144 passed** |
| Database tool tests | `pnpm db:test` | **42 / 42 passed** |
| .NET unit tests | `dotnet test tests/Velora.UnitTests/Velora.UnitTests.csproj --no-restore` | **736 / 736 passed** |
| .NET architecture tests | `dotnet test tests/Velora.Architecture.Tests/Velora.Architecture.Tests.csproj --no-restore` | **15 / 15 passed** |
| PostgreSQL-backed integration tests | `dotnet test tests/Velora.IntegrationTests` | **182 / 182 passed** |
| Playwright web quality suite | `pnpm web:quality` | **604 / 604 passed** |
| TypeScript typecheck | `pnpm --dir src/Clients/web run typecheck` | passed |
| Production web build + service worker | `pnpm web:build` | passed (fonts incl. Cormorant precached) |
| Web size budget | `pnpm web:size` | OK (JS 353.9 kB / 380 kB, CSS 42.5 kB / 60 kB gzip) |
| DB migration/seed/data validation | `pnpm db:check`, `pnpm db:check-sql`, `pnpm db:check-migration-safety`, `pnpm data:validate` | OK |
| OpenAPI contract drift check | `pnpm openapi:check` | no drift (172 paths) |
| UI copy guard | `pnpm lint:i18n` | OK |
| Forbidden pattern guard | `pnpm lint:forbidden` | OK |
| CI workflow guardian | `pnpm security:ci` | OK |
| Terraform data/media/seller-photo/budget/observability/policy guards | `pnpm security:terraform` | OK |
| Runtime and observability wiring guards | `pnpm security:runtime`, `pnpm security:observability` | OK |
| Markdown local links | `pnpm link-check` | OK |

Additional suites and commands in the repository:

- `pnpm web:quality` — Playwright quality suite covering routes, axe, keyboard, RTL/LTR, contrast, visual regression, PWA and more (latest local run: **604/604 passed**).
- `pnpm web:quality:visual`, `pnpm web:quality:storybook`, `pnpm web:quality:pwa`.
- `pnpm --dir src/Clients/web run test:e2e` — live API + PostgreSQL E2E (previously 65/65 local on an earlier commit).
- `pnpm ssr:check` and `node src/Clients/web/scripts/verify-ssr.mjs` — requires a running API and built SSG output.
- `$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'; dotnet test tests/Velora.IntegrationTests` — PostgreSQL-backed integration tests (latest local run: **182/182 passed**).
- `pnpm security:dast`, `pnpm security:headers`, `pnpm security:runtime`, `pnpm security:observability`, `pnpm web:lighthouse`, `pnpm perf:smoke`, `pnpm perf:load`, `pnpm release:preflight`, `pnpm alerts:drill`.
- Cover/poster regeneration: `pnpm covers:generate` (Playwright Chromium + Sharp; deterministic output from real tokens/messages/fonts).

---

<a id="en-9"></a>

## 9. DevOps and monitoring

### 9.1 GitHub Actions

| Workflow | Purpose |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Backend build/unit/architecture/integration tests, frontend quality/visual/PWA/Storybook jobs, web build and size budget, SSG/SSR checks, security and policy guards, artifact uploads |
| [`nightly.yml`](.github/workflows/nightly.yml) | Scheduled deeper checks and security/perf reporting |
| [`cd.yml`](.github/workflows/cd.yml) | Build/push API and web images to ECR, SBOM + provenance attestations, migration task, ECS deployment with rollback path |
| [`infra-deploy.yml`](.github/workflows/infra-deploy.yml) | OIDC-authenticated Terraform plan/apply pipeline for infrastructure changes |
| [`drift.yml`](.github/workflows/drift.yml) | Plan-only infrastructure drift detection; never applies changes |

All workflows use pinned actions, explicit permissions, timeouts and release gates. The CI guardian (`pnpm security:ci`) statically verifies these invariants.

### 9.2 Infrastructure as code

Terraform under [`infra/terraform/`](infra/terraform) describes a production-shaped AWS topology: VPC/network, ECS Fargate services with autoscaling, ECR, ALB, WAF, RDS, ElastiCache, EFS, S3 buckets (media, seller photos, data protection), CloudFront, KMS, Secrets Manager, CloudWatch/AMP/SNS alarms, observability dashboard, migration task definition, and environment tfvars examples. The global policy guard (`pnpm security:terraform`, `pnpm security:policy`) plus unit tests reject public buckets, mutable ECR tags, plaintext edge listeners, missing WAF rules, public ECS tasks, migration-as-a-service, unsafe tfvars and embedded secrets. Runbook: [`cloud-deploy.md`](docs/operations/runbooks/cloud-deploy.md); Terraform notes: [`infra/README.md`](infra/README.md).

### 9.3 Observability and operations

- Health: `/health/live` reports process liveness; `/health/ready` reports database and outbox backlog as JSON (without sensitive production details).
- Metrics/traces: OpenTelemetry collector, Prometheus scrape config, Grafana dashboard provisioning, Alertmanager and blackbox exporter in Compose; Terraform provisions AMP workspace, alert rules, SNS topics and an ADOT sidecar.
- Durable processes: outbox relay, email outbox, seller photo cleanup hosted service, backup/restore/verify scripts and PITR runbooks.
- Runbooks: [on-call](docs/operations/runbooks/on-call.md), [CI/CD](docs/operations/runbooks/ci-cd.md), [migration job](docs/operations/runbooks/migration-job.md), [database restore](docs/operations/runbooks/database-restore.md), [local PostgreSQL](docs/operations/runbooks/local-postgres-native.md), [cloud deploy](docs/operations/runbooks/cloud-deploy.md).

---

<a id="en-10"></a>

## 10. Documentation

Documentation is treated as part of the product: decisions, security, operations and project status are all written down.

- [Documentation index](docs/README.md)
- [Architecture Decision Records](docs/adr/README.md)
- [Reality matrix](docs/roadmap/reality-matrix.md) and [G1 readiness](docs/dod/g1-readiness.md)
- [Premium web experience catalogue](docs/roadmap/premium-web-experience-upgrade.md) and [master roadmap](docs/roadmap/premium-web-experience-master-roadmap.md)
- [Definition of Done](docs/definition-of-done.md), [Risk Register](docs/risk-register.md)
- [Brand book](docs/brand/brand-book.md), [themes](docs/brand/themes.md), [design tokens](docs/brand/design-tokens.md), [logo](docs/brand/logo.md), [print](docs/brand/print.md)
- [Security policy](docs/security/security-policy.md), [threat model](docs/security/threat-model.md), [quality gates](docs/security/quality-gates.md), [permission matrix](docs/security/permission-matrix.md), [secrets management](docs/security/secrets-management.md)
- [Frontend quality](docs/engineering/frontend-quality.md), [quality reports](docs/quality/README.md)
- [Operations launch readiness](docs/operations/launch-readiness.md), [runbooks](docs/operations/runbooks/first-ten.md), [cloud deploy](docs/operations/runbooks/cloud-deploy.md), [CI/CD](docs/operations/runbooks/ci-cd.md), [migration job](docs/operations/runbooks/migration-job.md)
- [Infrastructure as Code](infra/README.md), [data pipeline](data/README.md)
- [Cover manifest](docs/covers/manifest.json)

---

<a id="en-11"></a>

## 11. Getting started

### 11.1 Prerequisites

| Tool | Version / notes |
|---|---|
| .NET SDK | 10.0.101 (pinned in `global.json`) |
| Node.js | 22 or newer |
| pnpm | 9.12.0 (repository `packageManager`) |
| PostgreSQL | 17 — portable local cluster (Windows path `pnpm db:pg:setup`) or Docker Compose; optional for mock-only frontend |
| Playwright Chromium | required for quality suites and cover generation (`pnpm --dir src/Clients/web exec playwright install chromium`) |
| Docker / WSL | optional; needed for the full compose stack, MinIO, Redis and observability containers |

### 11.2 Recommended local path (Windows, no Docker)

A single shared `VELORA_DB_URL` connects every module and the `tools/db/*` utilities. The helper below starts the portable PostgreSQL cluster, waits for readiness, sets variables and runs the API (migrations and seeding run automatically in Development):

```powershell
# One-time: install the portable PostgreSQL cluster (F:\pg); details in the runbook
pnpm db:pg:setup

# Each time: database + environment + API on http://127.0.0.1:5080
pnpm dev:up

# Frontend with MSW mocks (no backend required)
pnpm install
$env:VITE_ENABLE_MOCKS = 'true'
pnpm web:dev
```

- Portable cluster runbook: [`docs/operations/runbooks/local-postgres-native.md`](docs/operations/runbooks/local-postgres-native.md). The default local port is `55432` because a Windows `postgresql-x64-*` service often occupies `5432`.
- Mailpit (portable, optional): `pnpm mailpit:setup` then `pnpm mailpit:start` (SMTP `127.0.0.1:1025`, UI/API `http://127.0.0.1:8025`), or `pnpm dev:up -- -WithMailpit`. Details: [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- Frontend dev server: `http://127.0.0.1:5173/` when running Vite with `pnpm web:dev`.

### 11.3 Docker path (optional)

```powershell
# 1) Database and cache
docker compose up -d db cache

# 2) Backend (Development migrations + seed run automatically)
dotnet run --project src/Host/Velora.Api

# Or the full container stack (API + web behind nginx on http://localhost:8080)
# The web image serves prerendered output; build SSG first with a running API:
#   $env:Seo__BaseUrl = 'https://velora.example'
#   pnpm --dir src/Clients/web run build:ssg
docker compose --profile app up --build
```

Default endpoints and ports:

- API: `http://localhost:5080` — OpenAPI at `/openapi/v1.json`, health at `/health/live` and `/health/ready`.
- Web (Vite dev): `http://localhost:5173`; compose web behind nginx: `http://localhost:8080`.
- PostgreSQL: portable `127.0.0.1:55432`; Docker `localhost:5432` / database `velora` / user `velora` / password `velora_dev`.
- Redis: `localhost:6379`; Compose cart uses the Redis adapter and falls back to in-process on outage (`/health/ready` reports `Degraded`).
- MinIO: API `localhost:9000`, console `localhost:9001`; `minio-init` creates bucket `velora-media` with anonymous read only for `processed/*` and a private quarantine prefix.
- Observability (Compose): Prometheus `http://localhost:9090`, Alertmanager `http://localhost:9093`, blackbox `http://localhost:9115`, collector metrics `8889`, OTLP `4317/4318`, Grafana `http://localhost:3000` when enabled. Alertmanager is a local sink without a real paging/email receiver.
- The frontend uses the real API by default (`VITE_ENABLE_MOCKS=false`; Vite proxies to `localhost:5080`). Set `VITE_ENABLE_MOCKS=true` in development to use the MSW fixtures without a backend.

Database bootstraps with a non-C locale (`C.UTF-8`), extensions `pg_trgm`, `unaccent`, `citext`, `pgcrypto`, and module schemas (`infra`, `catalog`, `identity`, `media`, `commerce`, `reporting`); init intentionally fails if the locale is wrong.

### 11.4 Data pipeline

1. Prepare data using [`data/vehicle-intake.template.csv`](data/vehicle-intake.template.csv) or JSON matching [`data/vehicle-intake.schema.json`](data/vehicle-intake.schema.json).
2. `pnpm data:validate` — fix errors and warnings.
3. `pnpm data:normalize` then `pnpm data:build` — generate seed and MSW fixtures.
4. List images with `node tools/vehicle-data/scripts/image-manifest.mjs <dir>` to capture Persian names, dimensions and SHA-256.
5. Full data guide: [`data/README.md`](data/README.md).

### 11.5 SSR / prerender build

```powershell
# Requires a running API with Seo__BaseUrl matching SITE_ORIGIN (default https://velora.example)
$env:Seo__BaseUrl = 'https://velora.example'
pnpm --dir src/Clients/web run build:ssg   # bilingual prerender from real API data
pnpm ssr:check                             # inspect HTML, JSON-LD, payload, sitemap
pnpm --dir src/Clients/web run preview:ssg # preview on http://127.0.0.1:4173
node src/Clients/web/scripts/verify-ssr.mjs
```

Production nginx (`docker/nginx/nginx.conf`) and the web Dockerfile serve only the prerendered `dist` output and fall back to `app-shell.html` for non-prerendered routes.

### 11.6 Regenerate covers and posters

```powershell
pnpm install
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

Outputs: the curated home-page showcase `docs/covers/velora-home-showcase.webp` (preserved when present; delete it first to regenerate from the live UI), 29 live-UI page covers under `docs/covers/pages/` (28 routes + checkout state), 42 live-UI theme posters under `docs/covers/themes/`, four gallery contact sheets under `docs/covers/gallery/`, and `docs/covers/manifest.json`. The generator starts an isolated Vite server with MSW fixtures on its own port, clears and regenerates the page, theme and gallery outputs, preserves the curated hero when present, and captures the real UI with Playwright before composing frames and encoding WebP with Sharp.

### Verification commands

```powershell
# .NET
dotnet build Velora.slnx
dotnet test tests/Velora.UnitTests
dotnet test tests/Velora.Architecture.Tests

# Integration tests need PostgreSQL (portable port 55432 shown)
$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
dotnet test tests/Velora.IntegrationTests

# Data
pnpm data:validate
pnpm data:normalize
pnpm data:build

# Web
pnpm --dir src/Clients/web run typecheck
pnpm web:lint
pnpm --dir src/Clients/web run lint:css
pnpm lint:i18n
pnpm lint:forbidden
pnpm web:build
pnpm web:size
pnpm web:quality
pnpm web:quality:visual
pnpm web:quality:storybook
pnpm web:quality:pwa

# Static quality, security and policies
pnpm quality:test
pnpm security:ci
pnpm security:terraform
pnpm security:policy
pnpm security:headers
pnpm security:runtime
pnpm security:observability
pnpm release:preflight
pnpm link-check

# Database and operations
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
pnpm db:backup
pnpm db:verify

# OpenAPI (running API in Development)
pnpm openapi:export
pnpm openapi:check
```

---

<a id="en-12"></a>

## 12. Project status

### What is verified

- Code, tests, static guards and documentation exist for the capabilities above.
- Local verification in this working tree: `quality:test` 144/144, `db:test` 42/42, `.NET` unit 736/736, architecture 15/15, PostgreSQL-backed integration 182/182, Playwright web quality 604/604, web typecheck, production web build and size budget, `lint:i18n`, `lint:forbidden`, `security:ci`, `security:terraform`, `security:runtime`, `security:observability`, and Markdown link-check are green. The OpenAPI contract check reports no drift (172 paths) against the running API.
- Earlier local runs recorded in the repository (historical) include a full Playwright quality suite (562/562 on an earlier commit), local live E2E (65/65 on an earlier commit), Lighthouse 28/28 local passes on an earlier commit, and PostgreSQL-backed targeted API integration suites.
- The reality matrix (updated 2026-12-31) records, out of 127 catalogued capabilities: **35 present, 38 partial, 29 absent, 18 deferred, 7 not applicable**; for the 20 tracked ideas: **8 present, 9 partial, 3 absent**. These are evidence-of-code/test/doc assessments, not CI or staging sign-off.

### What is not verified or not done

- **Data:** 29 sample vehicles / 13 brands, sample media and indicative prices. Real vehicle data, photos, licensing and verified prices are still required.
- **Payments:** no live PSP/escrow integration; Stripe Sandbox, legal review and PCI scope are unverified.
- **Cloud runtime:** Terraform `fmt`/`init`/`validate` and static policy tests pass, but real `plan`/`apply`/drift on AWS with remote state, OIDC, ECS/ECR/EFS/RDS/S3/CloudFront/ElastiCache runtime, migration jobs and backups/PITR are not verified. Docker/WSL was not available in the local environment, so Compose observability containers are statically checked only.
- **CI/staging:** the new public repository has not yet run GitHub Actions on this HEAD; Lighthouse, k6 calibrated load, ZAP/DAST, pen-test and release-gate evidence on staging/production are not yet verified.
- **Devices/assistive tech:** real screen readers, real mobile devices, Firefox and Safari are not verified; visual regression is a local Windows/Chromium baseline.
- **Email:** Mailpit local SMTP flow exists; real SMTP, SPF, DKIM, DMARC and deliverability are unverified.
- **Deferred / gated:** passkeys/WebAuthn, realtime SSE, hybrid semantic search, AI concierge, 3D/AR/configurator, heavy motion effects and privacy-preserving analytics are deferred or default-off behind flags.
- **Owners:** Security, Legal/Compliance and Finance/Payments Go/No-Go owners are still unassigned.

---

<a id="en-13"></a>

## 13. Closing words, slogan and license

VELORA is more than a car website. It is an effort to bring **trust, clarity and engineering discipline** to one of the larger decisions people make. Every layer, from the first pixel to the last deployment script, was built with that purpose.

<div align="center">

> ### VELORA
> ## *Cars, chosen with confidence.*

</div>

**Author and owner:** Mohammad Atash · [@MFCAtash](https://github.com/MFCAtash)

**Copyright © 2026 Mohammad Atash. All rights reserved.**

This project is publicly visible but **proprietary**; it is not open source. The source code, design, brand, covers and documentation belong exclusively to Mohammad Atash. No copying, modification, redistribution or commercial use is permitted without prior written permission. See [LICENSE](LICENSE) and [SECURITY.md](SECURITY.md).


---
---

<a id="fa"></a>

<div dir="rtl" align="center">

# VELORA

### ماشین، انتخاب مطمئن

**پلتفرم فول‌استک و دوزبانهٔ کاتالوگ و تجارت خودرو،<br>با مهندسی ماژولار از پایگاه داده تا رابط کاربری.**

</div>

---

## فهرست

۱. [معرفی](#fa-1)
۲. [مخاطبان و نیازمندی‌ها](#fa-2)
۳. [نمایش بصری](#fa-3)
۴. [پشتهٔ فناوری](#fa-4)
۵. [ویژگی‌ها و قابلیت‌ها](#fa-5)
۶. [مهندسی نرم‌افزار و معماری](#fa-6)
۷. [امنیت](#fa-7)
۸. [تست و کیفیت](#fa-8)
۹. [دیوآپس و مانیتورینگ](#fa-9)
۱۰. [مستندسازی](#fa-10)
۱۱. [شروع کار](#fa-11)
۱۲. [وضعیت پروژه](#fa-12)
۱۳. [سخن پایانی، شعار و مجوز](#fa-13)

---

<a id="fa-1"></a>

## ۱. معرفی

<div align="center">

<img loading="eager" fetchpriority="high" decoding="async" src="docs/covers/velora-home-showcase.webp" alt="صفحهٔ اصلی فارسی‌اول VELORA در دسکتاپ و موبایل" width="100%">

</div>

**VELORA خرید خودرو را از یک تصمیمِ پرتردید به انتخابی آگاهانه تبدیل می‌کند.**

این پلتفرم ممتاز خودرویی، هر قیمت، مشخصه و تصویر را ادعایی می‌داند که به منبع نیاز دارد. واقعیت‌های تأییدشده از قیمت‌های مرجع جدا می‌مانند و دادهٔ ناموجود، به‌جای آنکه ساخته شود، صادقانه «ناموجود» نمایش داده می‌شود.

VELORA تمام مسیر را پوشش می‌دهد. بازدیدکننده خودروها را کشف و مقایسه می‌کند، گاراژ شخصی می‌سازد و درخواست خرید می‌فرستد. فروشنده خودروی خود را در مسیری گام‌به‌گام ثبت می‌کند. تیم مدیریت نیز محتوا، فروش و بازبینی را از کنسول‌های نقش‌محور اداره می‌کند.

پشت این رابط چشم‌نواز، یک سامانهٔ مهندسی کامل قرار دارد: **بک‌اند ماژولار ‎.NET**، **فرانت‌اند React** با پیش‌رندر دوزبانه، پیام‌رسانی قابل اتکا، امنیت لایه‌ای، زیرساخت به‌صورت کد، مانیتورینگ، تست خودکار و مستندات دقیق.

### اصول طراحی

| اصل | معنای عملی |
|---|---|
| **حقیقت مقدم بر تزئین** | مدرک، منبع و تاریخ همراه ادعاهای مهم است |
| **دوزبانگی از پایه** | فارسی (راست‌به‌چپ) و انگلیسی (چپ‌به‌راست) ساختاری برابر دارند |
| **شکوه در سادگی** | پالت‌های گزیده، تایپوگرافی فاخر و حرکت آرام |
| **دسترس‌پذیری پیش‌فرض** | پشتیبانی کیبورد، فوکوس آشکار و تم‌های کنتراست‌آگاه |
| **عملیات قابل مشاهده** | بررسی سلامت، متریک، ردیابی، هشدار و دستورالعمل عملیاتی |

---

<a id="fa-2"></a>

## ۲. مخاطبان و نیازمندی‌ها

پرسش‌های واقعی هر گروه از مخاطبان به قابلیتی مشخص پاسخ داده شده است.

| مخاطب | نیاز | پاسخ VELORA |
|---|---|---|
| خریدار | «می‌توانم به این اطلاعات اعتماد کنم؟» | وضعیت منبع و تفکیک قیمت تأییدشده از مرجع |
| خریدار | «کدام خودرو مناسب من است؟» | جست‌وجو، فیلتر، مقایسه و ابزارهای تصمیم |
| کاربر بازگشتی | «از همان‌جا ادامه بدهم.» | گاراژ، علاقه‌مندی‌ها، جست‌وجوی ذخیره‌شده، هشدار و پیش‌نویس |
| فروشنده | «ثبت خودرو آسان باشد.» | فرم راهنما، Smart Paste، ترتیب عکس و وضعیت بازبینی |
| کارکنان | «یک فضای کاری امن داشته باشیم.» | کنسول مدیریت، CRM، گردش محتوا و مسیر ممیزی |
| راهبر سامانه | «خرابی را زود بفهمم.» | بررسی سلامت، داشبورد، هشدار و ابزار بازیابی |

**نیازمندی‌های غیرکارکردی:** امنیت هم‌راستا با OWASP ASVS L2، دسترس‌پذیری، برابری راست‌به‌چپ و چپ‌به‌راست، SEO دوزبانه، بودجهٔ کارایی و نگهداشت‌پذیری.

---

<a id="fa-3"></a>

## ۳. نمایش بصری

همهٔ کاورها از رابط در حال اجرا، با دادهٔ نمونه و در نمای دسکتاپ و موبایل گرفته شده‌اند.

### همهٔ صفحات (۲۹ کاور)

<table>
<tr>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/01-home.webp" alt="ولورا" width="100%"><br><sub>ولورا</sub></td>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/02-catalog.webp" alt="همهٔ برندها در یک نگاه" width="100%"><br><sub>همهٔ برندها در یک نگاه</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/03-vehicle-detail.webp" alt="پروندهٔ خودرو" width="100%"><br><sub>پروندهٔ خودرو</sub></td>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/04-listing-detail.webp" alt="جزئیات آگهی" width="100%"><br><sub>جزئیات آگهی</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/05-compare.webp" alt="مقایسه خودروها" width="100%"><br><sub>مقایسه خودروها</sub></td>
<td width="50%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/06-favorites.webp" alt="علاقه‌مندی‌ها و خودروهای ذخیره‌شده" width="100%"><br><sub>علاقه‌مندی‌ها و خودروهای ذخیره‌شده</sub></td>
</tr>
</table>

<details>
<summary><b>نمایش همهٔ کاورها</b></summary>

<table>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/07-garage.webp" alt="گاراژ و مجموعه‌ها" width="100%"><br><sub>گاراژ و مجموعه‌ها</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/08-alerts.webp" alt="هشدارها، قوانین و اعلان‌ها" width="100%"><br><sub>هشدارها، قوانین و اعلان‌ها</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/09-orders.webp" alt="پیگیری سفارش و تحویل" width="100%"><br><sub>پیگیری سفارش و تحویل</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/10-account.webp" alt="مدیریت حساب" width="100%"><br><sub>مدیریت حساب</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/11-payments.webp" alt="پیگیری پرداخت" width="100%"><br><sub>پیگیری پرداخت</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/12-admin.webp" alt="کنسول ادمین" width="100%"><br><sub>کنسول ادمین</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/13-crm.webp" alt="قیف فروش CRM" width="100%"><br><sub>قیف فروش CRM</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/14-sales.webp" alt="فروش و پیشنهادها" width="100%"><br><sub>فروش و پیشنهادها</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/15-sell.webp" alt="فروش خودرو" width="100%"><br><sub>فروش خودرو</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/16-articles.webp" alt="مقالات و راهنماها" width="100%"><br><sub>مقالات و راهنماها</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/17-article-reader.webp" alt="خوانندهٔ تحریریه" width="100%"><br><sub>خوانندهٔ تحریریه</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/18-offline.webp" alt="بستهٔ محتوای آفلاین" width="100%"><br><sub>بستهٔ محتوای آفلاین</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/19-about.webp" alt="خودرو، با اطلاعاتی که می‌توان به آن تکیه کرد" width="100%"><br><sub>خودرو، با اطلاعاتی که می‌توان به آن تکیه کرد</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/20-styleguide.webp" alt="کامپوننت‌های نوری برند" width="100%"><br><sub>کامپوننت‌های نوری برند</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/21-cart.webp" alt="سبد خرید" width="100%"><br><sub>سبد خرید</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/22-checkout.webp" alt="ثبت درخواست خرید" width="100%"><br><sub>ثبت درخواست خرید</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/23-login.webp" alt="ورود به حساب" width="100%"><br><sub>ورود به حساب</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/24-register.webp" alt="ساخت حساب" width="100%"><br><sub>ساخت حساب</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/25-verify-email.webp" alt="تأیید ایمیل" width="100%"><br><sub>تأیید ایمیل</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/26-forgot-password.webp" alt="بازیابی رمز عبور" width="100%"><br><sub>بازیابی رمز عبور</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/27-reset-password.webp" alt="تعیین رمز عبور جدید" width="100%"><br><sub>تعیین رمز عبور جدید</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/28-mfa.webp" alt="تأیید دومرحله‌ای" width="100%"><br><sub>تأیید دومرحله‌ای</sub></td>
<td width="33%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/pages/29-not-found.webp" alt="صفحه پیدا نشد" width="100%"><br><sub>صفحه پیدا نشد</sub></td>
</tr>
</table>

</details>

### همهٔ ۴۲ تم

![themes](docs/covers/gallery/themes-overview-1.webp)

<details>
<summary><b>نمایش همهٔ تم‌ها</b></summary>

<table>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/01-obsidian.webp" alt="اُبسیدیان طلایی" width="100%"><br><sub>اُبسیدیان طلایی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/02-sapphire.webp" alt="سافایر نیمه‌شب" width="100%"><br><sub>سافایر نیمه‌شب</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/03-rosso.webp" alt="روسو کورسا" width="100%"><br><sub>روسو کورسا</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/04-emerald.webp" alt="زمرد شب" width="100%"><br><sub>زمرد شب</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/05-bronze.webp" alt="برنز صحرا" width="100%"><br><sub>برنز صحرا</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/06-amethyst.webp" alt="آمیتیست شب" width="100%"><br><sub>آمیتیست شب</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/07-monaco.webp" alt="موناکو" width="100%"><br><sub>موناکو</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/08-carbon.webp" alt="کربن لایم" width="100%"><br><sub>کربن لایم</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/09-bordeaux.webp" alt="بوردو مخملی" width="100%"><br><sub>بوردو مخملی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/10-teal.webp" alt="تیل اقیانوس" width="100%"><br><sub>تیل اقیانوس</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/11-aurora.webp" alt="اوبسیدین شفق" width="100%"><br><sub>اوبسیدین شفق</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/12-nebula.webp" alt="سحابی بنفش" width="100%"><br><sub>سحابی بنفش</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/13-voltage.webp" alt="ولتاژ سایان" width="100%"><br><sub>ولتاژ سایان</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/14-ember.webp" alt="اخگر سرخ" width="100%"><br><sub>اخگر سرخ</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/15-solar.webp" alt="کهربای خورشیدی" width="100%"><br><sub>کهربای خورشیدی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/16-magenta.webp" alt="سرخابی نئون" width="100%"><br><sub>سرخابی نئون</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/17-indigo.webp" alt="نیلی الکتریک" width="100%"><br><sub>نیلی الکتریک</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/18-copper.webp" alt="مس غروب" width="100%"><br><sub>مس غروب</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/19-holo.webp" alt="هولو منشوری" width="100%"><br><sub>هولو منشوری</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/20-solaris.webp" alt="سولاریس کهربایی" width="100%"><br><sub>سولاریس کهربایی</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/21-abyss.webp" alt="اعماق فیروزه‌ای" width="100%"><br><sub>اعماق فیروزه‌ای</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/22-titanium.webp" alt="تیتانیوم یخی" width="100%"><br><sub>تیتانیوم یخی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/23-velvet.webp" alt="مخمل یاقوتی" width="100%"><br><sub>مخمل یاقوتی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/24-liquid-chrome.webp" alt="کروم مایع" width="100%"><br><sub>کروم مایع</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/25-prism-refract.webp" alt="منشور شکست" width="100%"><br><sub>منشور شکست</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/26-sakura-noir.webp" alt="ساکورای مخملی" width="100%"><br><sub>ساکورای مخملی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/27-ocean-abyss.webp" alt="اقیانوس عمیق" width="100%"><br><sub>اقیانوس عمیق</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/28-volcanic-ash.webp" alt="خاکستر آتشفشان" width="100%"><br><sub>خاکستر آتشفشان</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/29-patina-copper.webp" alt="مس زنگار" width="100%"><br><sub>مس زنگار</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/30-lunar-silver.webp" alt="نقرهٔ ماه" width="100%"><br><sub>نقرهٔ ماه</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/31-neon-grid.webp" alt="شبکهٔ نئون" width="100%"><br><sub>شبکهٔ نئون</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/32-royal-garnet.webp" alt="یاقوت سلطنتی" width="100%"><br><sub>یاقوت سلطنتی</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/33-celestial-gold.webp" alt="طلای آسمانی" width="100%"><br><sub>طلای آسمانی</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/34-pearl-daylight.webp" alt="مروارید روشن" width="100%"><br><sub>مروارید روشن</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/35-ivory-sand.webp" alt="عاج و شن" width="100%"><br><sub>عاج و شن</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/36-orosi-night.webp" alt="ارسیِ شب" width="100%"><br><sub>ارسیِ شب</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/37-zarrin-qalam.webp" alt="زرین‌قلم" width="100%"><br><sub>زرین‌قلم</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/38-abnus-silver.webp" alt="آبنوس نقره‌ای" width="100%"><br><sub>آبنوس نقره‌ای</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/39-anar-yalda.webp" alt="انار یلدا" width="100%"><br><sub>انار یلدا</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/40-mah-kavir.webp" alt="ماه کویر" width="100%"><br><sub>ماه کویر</sub></td>
</tr>
<tr>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/41-sahar-baran.webp" alt="سحر باران" width="100%"><br><sub>سحر باران</sub></td>
<td width="25%" align="center" valign="top"><img loading="lazy" decoding="async" src="docs/covers/themes/42-firouzeh-dawn.webp" alt="فیروزهٔ سپیده" width="100%"><br><sub>فیروزهٔ سپیده</sub></td>
</tr>
</table>

</details>

---

<a id="fa-4"></a>

## ۴. پشتهٔ فناوری

### زبان‌های برنامه‌نویسی و نشانه‌گذاری

| زبان | کاربرد |
|---|---|
| C# | بک‌اند، منطق دامنه و تست‌های ‎.NET |
| TypeScript / TSX | برنامهٔ فرانت‌اند |
| JavaScript (Node.js ESM) | ابزارهای ساخت، کیفیت، امنیت و داده |
| SQL | ساختار پایگاه داده، افزونه‌ها و جست‌وجو |
| CSS و HTML | سیستم طراحی و نشانه‌گذاری |
| HCL | زیرساخت Terraform |
| PowerShell | اسکریپت‌های توسعهٔ محلی در ویندوز |
| YAML و JSON | خط لولهٔ CI/CD، کانتینر و پیکربندی |

### بک‌اند

| دسته | فناوری‌ها |
|---|---|
| زیرساخت اجرا | .NET 10، ASP.NET Core Minimal APIs، OpenAPI |
| دسترسی به داده | Entity Framework Core 10، Npgsql |
| اعتبارسنجی | FluentValidation |
| کار پس‌زمینه | Hangfire با ذخیره‌سازی PostgreSQL |
| امنیت | ASP.NET Core Data Protection، Argon2 (Konscious) |
| پردازش رسانه | SkiaSharp |
| ذخیره‌سازی شیء و کش | AWS SDK برای S3، StackExchange.Redis |
| لاگ و تله‌متری | Serilog، OpenTelemetry |

### داده و ذخیره‌سازی

| دسته | فناوری‌ها |
|---|---|
| پایگاه داده | PostgreSQL 17 با `pg_trgm`، جست‌وجوی متن کامل، `unaccent`، `citext`، `pgcrypto` |
| کش | Redis 7 |
| ذخیره‌سازی شیء | Amazon S3 و MinIO برای توسعهٔ محلی |

### فرانت‌اند

| دسته | فناوری‌ها |
|---|---|
| هسته | React 19، TypeScript 5.9، React Router 7 |
| ساخت و رندر | Vite 7، رندر سمت سرور و پیش‌رندر ایستا |
| شبیه‌سازی API | Mock Service Worker (MSW) |
| کارگاه کامپوننت | Storybook با افزونه‌های دسترس‌پذیری و مستندات |
| امکانات | Service Worker و PWA، `qrcode-generator` |
| دارایی‌ها | Sharp و فونت‌های خودمیزبان Amiri، Cormorant Garamond و DM Sans |
| کیفیت کد | ESLint، typescript-eslint، Stylelint |

### تست

| دسته | فناوری‌ها |
|---|---|
| ‎.NET | xUnit، NetArchTest، میزبان تست ASP.NET Core، Testcontainers، EF Core InMemory، Coverlet |
| مرورگر | Playwright، axe-core |
| ابزارها | اجراکنندهٔ تست Node.js، اعتبارسنجی اسکیما با Ajv |
| کارایی | k6، Lighthouse CI |

### دیوآپس، ابر و مانیتورینگ

| دسته | فناوری‌ها |
|---|---|
| مدیریت پکیج | فضای کاری pnpm، مدیریت متمرکز NuGet |
| کانتینر | Docker، Docker Compose، nginx |
| CI/CD | GitHub Actions، OIDC، SBOM و گواهی منشأ |
| زیرساخت به‌صورت کد | Terraform |
| سرویس‌های AWS | VPC، ECS Fargate، ECR، ALB، WAF، RDS، ElastiCache، EFS، S3، CloudFront، KMS، Secrets Manager |
| مانیتورینگ | OpenTelemetry Collector، Prometheus، Grafana، Alertmanager، Blackbox Exporter، Amazon Managed Prometheus، SNS |
| ایمیل محلی | Mailpit |

---

<a id="fa-5"></a>

## ۵. ویژگی‌ها و قابلیت‌ها

### ۵.۱ کاتالوگ و کشف
- پروندهٔ خودرو با مشخصات، تریم، رسانه و وضعیت قیمت.
- گیت انتشار که رکوردهای بایگانی‌شده را از صفحات عمومی دور نگه می‌دارد.
- جست‌وجوی سازگار با فارسی با ترکیب متن کامل و شباهت حروف.
- پیشنهادها، خودروهای مشابه، فیلترهای قابل حذف و نشانی قابل اشتراک.
- پالت فرمان (Ctrl/Cmd+K) و جست‌وجوی صوتی اختیاری.

### ۵.۲ مقایسه و ابزارهای تصمیم
- مقایسهٔ کنار هم با تفاوت‌ها، بهترین مقدارها و نشانگر دادهٔ ناموجود.
- پیوند اشتراک مقایسه و کد QR.
- هزینهٔ مالکیت، راهنمای وزنی، تریم‌یاب، بودجهٔ معکوس و گذرنامهٔ شواهد (پشت پرچم قابلیت).
- نبض بازار با حفظ حریم خصوصی و پنهان‌سازی نمونه‌های کوچک.

### ۵.۳ فضای شخصی
- علاقه‌مندی‌ها، گاراژ، مجموعه‌ها و یادداشت‌ها.
- جست‌وجوهای ذخیره‌شده، قوانین هشدار و صندوق اعلان.

### ۵.۴ تجارت و فروش
- سبد خرید، درخواست خرید و پیش‌فاکتور.
- پیگیری سفارش، تحویل و وضعیت پرداخت با بارگذاری رسید.
- قیف CRM با مراحل سرنخ و ساخت پیش‌فاکتور.

### ۵.۵ مسیر فروشنده
- ثبت مرحله‌ای با Smart Paste و مرتب‌سازی عکس.
- پردازش خصوصی عکس، تبدیل به WebP و حذف فرادادهٔ مکانی.
- صف بازبینی با ثبت اجباری دلیل رد و اعلان به مالک.

### ۵.۶ محتوا و مدیریت
- گردش پیش‌نویس، بازبینی، زمان‌بندی، انتشار و بایگانی.
- مقایسه و بازگردانی نسخه‌ها.
- بارگذاری رسانه با قرنطینه، مدیریت پرچم قابلیت و مسیر ممیزی.

### ۵.۷ هویت و حریم خصوصی
- ثبت‌نام، تأیید ایمیل، ورود و بازیابی رمز.
- احراز هویت دومرحله‌ای TOTP با کدهای بازیابی.
- مدیریت نشست‌ها و مرکز حریم خصوصی.

### ۵.۸ رابط و تجربهٔ کاربری
- ۴۲ تم (۳۷ تیره و ۵ روشن) و Theme Studio با سنجش زندهٔ کنتراست.
- طراحی واکنش‌گرا با پشتیبانی کامل راست‌به‌چپ و چپ‌به‌راست.
- پیمایش با کیبورد، مدیریت فوکوس و احترام به کاهش حرکت.
- PWA قابل نصب، بستهٔ مقالات آفلاین و برگه‌های آمادهٔ چاپ.
- SEO دوزبانه: پیش‌رندر، canonical و `hreflang`، ‏JSON-LD و Sitemap.

---

<a id="fa-6"></a>

## ۶. مهندسی نرم‌افزار و معماری

VELORA محصولی فول‌استک به معنای واقعی است: رابط، API، داده، زیرساخت و عملیات به‌عنوان یک سامانهٔ یکپارچه طراحی شده‌اند.

### ۶.۱ بک‌اند قوی و ماژولار
- شش ماژول کسب‌وکار، هرکدام با لایه‌ها، اسکیمای پایگاه داده و مایگریشن مستقل.
- ارتباط ماژول‌ها از طریق قرارداد و رویداد یکپارچه‌سازی، نه دسترسی به جدول یکدیگر.
- الگوی Outbox/Inbox با تلاش مجدد، Backoff و Dead-letter.
- کلید Idempotency و کنترل هم‌روندی ETag در برابر نوشتن تکراری و متعارض.

### ۶.۲ فرانت‌اند متمایز
- React کامپوننت‌محور با تایپ سخت‌گیرانه و تفکیک کد در سطح مسیر.
- رندر سمت سرور و پیش‌رندر در هر دو زبان.
- سیستم طراحی مبتنی بر توکن، فراتر از یک پوستهٔ ساده.
- Mockهای منطبق بر قرارداد برای توسعهٔ رابط بدون بک‌اند.

### ۶.۳ کدنویسی تمیز و اصولی
- **جداسازی مسئولیت‌ها:** قواعد دامنه از زیرساخت جدا هستند.
- **وابستگی‌های کنترل‌شده:** تست معماری جهت نادرست وابستگی را رد می‌کند.
- **ایمنی نوع:** Nullable Reference Types در C# و TypeScript سخت‌گیرانه.
- **یکدستی:** قواعد مشترک ویرایشگر، Linterها و نسخه‌بندی متمرکز پکیج‌ها.
- **تصمیم‌های مکتوب:** اسناد ADR دلیل انتخاب‌های معماری را توضیح می‌دهند.

### ۶.۴ Modular Monolith

بک‌اند شش ماژول کسب‌وکار و Building Block مشترک دارد:

```text
src/
├─ BuildingBlocks/          Domain / Application / Infrastructure / Contracts
├─ Modules/
│  ├─ Catalog/              خودرو، تریم، رسانه، جست‌وجو، مقایسه/تصمیم، نبض بازار، SEO
│  ├─ Commerce/             آگهی، سبد، فروش، سفارش، پرداخت، CRM، فروش توسط مالک
│  ├─ Content/              مقاله، نسخه، ترجمه، انتشار، بستهٔ آفلاین
│  ├─ Identity/             حساب، نشست، MFA، Outbox ایمیل، حریم خصوصی/داده
│  ├─ Inventory/            رکورد موجودی و دسترس‌پذیری
│  └─ Platform/             Feature Flag، پیش‌نویس فرم، عملیات Outbox، Audit/Media
├─ Host/Velora.Api/         Composition Root، endpointهای Minimal API، سلامت/OpenAPI
└─ Clients/web/             React + Vite + MSW، اسکریپت‌های SSR/Prerender، تست‌های کیفیت
tests/                      Unit / Architecture / Integration
data/                       اسکیما/قالب ورودی، برند/مدل/Seed
tools/                      کیفیت/امنیت/استقرار/انتشار/DB/Perf/کاور/لینک‌چک
docs/                       ADR، برند، امنیت، عملیات، نقشه راه، گزارش کیفیت
infra/terraform/            زیرساخت AWS به‌صورت کد، bootstrap و tfvars محیط‌ها
docker/ + compose.yaml      استک محلی/Staging، nginx، initdb
```

قواعد وابستگی که در هر Build با `NetArchTest` بررسی می‌شوند:

- `Domain → ∅`، `Application → Domain`، `Infrastructure → Application`، `Api → Application`.
- هر ماژول Schema و مایگریشن خودش را دارد؛ جدول‌های مشترک Outbox/Inbox/Idempotency/Audit در Schema `infra` هستند.
- ارتباط بین ماژول‌ها فقط از `Contracts` و Integration Eventها؛ بدون Query مستقیم به Schema ماژول دیگر.
- مالکیت دامنه در [ADR-006](docs/adr/ADR-006-domain-ownership.md)، مرز ماژول در [ADR-013](docs/adr/ADR-013-modular-monolith.md) و Outbox مشترک در [ADR-017](docs/adr/ADR-017-centralized-outbox.md) ثبت شده‌اند.

### ۶.۵ داده و پیام‌رسانی

- **خط لولهٔ ورودی:** `data/vehicle-intake.template.csv` + `data/vehicle-intake.schema.json` → `pnpm data:validate` → `pnpm data:normalize` → `pnpm data:build` که Seed و Fixtureهای MSW را می‌سازد؛ Manifest تصاویر ابعاد، نام‌ها و SHA-256 را ثبت می‌کند. راهنمای کامل: [`data/README.md`](data/README.md).
- **Outbox/Inbox:** Outbox تراکنشی با Claim از طریق `FOR UPDATE SKIP LOCKED`، Lease، Backoff، Dead-letter و Inbox یکتای هر Consumer؛ Runbook: [`docs/operations/runbooks/outbox-relay.md`](docs/operations/runbooks/outbox-relay.md).
- **ایمیل:** `identity.email_outbox` پایدار، ارسال SMTP، Retry/Dead-letter، Health Check `identity-email` و Mailpit برای تأیید محلی. جزئیات: [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- **پرداخت:** پیگیری وضعیت، رسید و بارگذاری مدرک پیاده شده؛ هیچ PSP/Escrow واقعی متصل نیست.

---

<a id="fa-7"></a>

## ۷. امنیت

- پیکربندی Production در Startup اعتبارسنجی می‌شود (`StartupConfigurationGuard`)؛ Secretها باید از Secret Manager بیایند و هرگز در مخزن نباشند ([secrets-management.md](docs/security/secrets-management.md)).
- محافظت CSRF، بررسی مالکیت ضد-IDOR، سیاست نقش/مجوز، Rate Limit با `Retry-After`، رخداد Audit و کلید Idempotency روی endpointهای تغییر حالت.
- هدرهای امنیتی، payload بیرونی Hydration سازگار با CSP، بدون Web Storage (`lint:forbidden`)، بدون `eval`/`innerHTML`، TypeScript سخت‌گیرانه و گاردهای ایستا در CI.
- مدل تهدید: [`docs/security/threat-model.md`](docs/security/threat-model.md)؛ گیت‌های کیفیت: [`docs/security/quality-gates.md`](docs/security/quality-gates.md)؛ مجوزها: [`docs/security/permission-matrix.md`](docs/security/permission-matrix.md).

---

<a id="fa-8"></a>

## ۸. تست و کیفیت

راهبرد تست، سطوح واحد، معماری، یکپارچگی، مرورگر، دسترس‌پذیری، ظاهری، کارایی و امنیت را دربر می‌گیرد.

مخزن چهار سطح تأیید را از هم جدا می‌کند: تست‌های ایستا/واحد، تست‌های یکپارچهٔ وابسته به دیتابیس، مجموعه‌های کیفیت مرورگر و تأیید runtime بیرونی. گروه اول همه‌جا اجرا می‌شود؛ بقیه به PostgreSQL، مرورگرهای Playwright، Docker یا اعتبارنامهٔ ابری نیاز دارند.

### تأییدشده به‌صورت محلی در این درخت کاری

| بررسی | دستور | آخرین نتیجهٔ محلی |
|---|---|---|
| تست‌های ابزار کیفیت/امنیت/استقرار/سیاست | `pnpm quality:test` | **۱۴۴ / ۱۴۴ موفق** |
| تست‌های ابزار دیتابیس | `pnpm db:test` | **۴۲ / ۴۲ موفق** |
| تست‌های واحد .NET | `dotnet test tests/Velora.UnitTests/Velora.UnitTests.csproj --no-restore` | **۷۳۶ / ۷۳۶ موفق** |
| تست‌های معماری .NET | `dotnet test tests/Velora.Architecture.Tests/Velora.Architecture.Tests.csproj --no-restore` | **۱۵ / ۱۵ موفق** |
| تست‌های یکپارچگی PostgreSQL | `dotnet test tests/Velora.IntegrationTests` | **۱۸۲ / ۱۸۲ موفق** |
| مجموعهٔ کیفیت Playwright وب | `pnpm web:quality` | **۶۰۴ / ۶۰۴ موفق** |
| Typecheck فرانت‌اند | `pnpm --dir src/Clients/web run typecheck` | موفق |
| Build تولیدی وب + Service Worker | `pnpm web:build` | موفق (فونت‌ها از جمله Cormorant پیش‌کش شدند) |
| بودجهٔ حجم وب | `pnpm web:size` | OK (JS ‏۳۵۳٫۹ از ۳۸۰ کیلوبایت، CSS ‏۴۲٫۵ از ۶۰ کیلوبایت gzip) |
| بررسی Migration/Seed/Data | `pnpm db:check`، `pnpm db:check-sql`، `pnpm db:check-migration-safety`، `pnpm data:validate` | OK |
| بررسی Drift قرارداد OpenAPI | `pnpm openapi:check` | بدون Drift (۱۷۲ مسیر) |
| گارد متن UI | `pnpm lint:i18n` | OK |
| گارد الگوهای ممنوع | `pnpm lint:forbidden` | OK |
| گارد Workflowهای CI | `pnpm security:ci` | OK |
| گاردهای Terraform (داده/رسانه/عکس فروشنده/بودجه/رصدپذیری/سیاست) | `pnpm security:terraform` | OK |
| گاردهای اتصال Runtime و Observability | `pnpm security:runtime`، `pnpm security:observability` | OK |
| لینک‌های محلی Markdown | `pnpm link-check` | OK |

مجموعه‌ها و دستورهای تکمیلی مخزن:

- `pnpm web:quality` — مجموعهٔ کیفیت Playwright شامل مسیرها، axe، کیبورد، RTL/LTR، کنتراست، Visual Regression، PWA و… (آخرین اجرای محلی: **۶۰۴/۶۰۴ موفق**).
- `pnpm web:quality:visual`، `pnpm web:quality:storybook`، `pnpm web:quality:pwa`.
- `pnpm --dir src/Clients/web run test:e2e` — E2E با API زنده و PostgreSQL (قبلاً ۶۵/۶۵ محلی روی Commit قدیمی‌تر).
- `pnpm ssr:check` و `node src/Clients/web/scripts/verify-ssr.mjs` — نیازمند API در حال اجرا و خروجی SSG.
- تست‌های Integration با PostgreSQL: `$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'; dotnet test tests/Velora.IntegrationTests` (آخرین اجرای محلی: **۱۸۲/۱۸۲ موفق**).
- `pnpm security:dast`، `pnpm security:headers`، `pnpm security:runtime`، `pnpm security:observability`، `pnpm web:lighthouse`، `pnpm perf:smoke`، `pnpm perf:load`، `pnpm release:preflight`، `pnpm alerts:drill`.
- بازتولید کاور/پوستر: `pnpm covers:generate` (Playwright Chromium + Sharp؛ خروجی قطعی از توکن‌ها/پیام‌ها/فونت‌های واقعی).

---

<a id="fa-9"></a>

## ۹. دیوآپس و مانیتورینگ

### ۹.۱ GitHub Actions

| Workflow | کارکرد |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Build/Unit/Architecture/Integration بک‌اند، Jobهای کیفیت/Visual/PWA/Storybook فرانت‌اند، Build وب و بودجهٔ حجم، بررسی SSG/SSR، گاردهای امنیت/سیاست و آپلود آرتیفکت |
| [`nightly.yml`](.github/workflows/nightly.yml) | بررسی‌های عمیق‌تر زمان‌بندی‌شده و گزارش امنیت/کارایی |
| [`cd.yml`](.github/workflows/cd.yml) | Build/Push ایمیج API و وب به ECR، SBOM و Provenance، تسک مایگریشن، استقرار ECS با مسیر Rollback |
| [`infra-deploy.yml`](.github/workflows/infra-deploy.yml) | خط لولهٔ Terraform Plan/Apply با احراز هویت OIDC برای تغییرات زیرساخت |
| [`drift.yml`](.github/workflows/drift.yml) | تشخیص Drift زیرساخت فقط با Plan؛ هرگز Apply نمی‌کند |

همهٔ Workflowها Actionهای پین‌شده، مجوز صریح، Timeout و Release Gate دارند. گارد CI (`pnpm security:ci`) این ویژگی‌ها را به‌صورت ایستا بررسی می‌کند.

### ۹.۲ زیرساخت به‌صورت کد

Terraform زیر [`infra/terraform/`](infra/terraform) توپولوژی Production-شکل AWS را توصیف می‌کند: VPC/شبکه، سرویس‌های ECS Fargate با Autoscaling، ECR، ALB، WAF، RDS، ElastiCache، EFS، Bucketهای S3 (رسانه، عکس فروشنده، حفاظت داده)، CloudFront، KMS، Secrets Manager، هشدارهای CloudWatch/AMP/SNS، داشبورد رصدپذیری، تعریف تسک مایگریشن و نمونه‌های tfvars محیط‌ها. گارد سراسری سیاست (`pnpm security:terraform`، `pnpm security:policy`) و تست‌های واحد، Bucket عمومی، تگ متغیر ECR، Listener بدون TLS، نبود قانون WAF، تسک ECS عمومی، مایگریشن به‌صورت سرویس، tfvars ناامن و Secret جاسازی‌شده را رد می‌کنند. Runbook: [`cloud-deploy.md`](docs/operations/runbooks/cloud-deploy.md)؛ توضیحات Terraform: [`infra/README.md`](infra/README.md).

### ۹.۳ رصدپذیری و عملیات

- سلامت: `/health/live` زنده‌بودن Process؛ `/health/ready` دیتابیس و Backlog Outbox را به‌صورت JSON (بدون جزئیات حساس Production) گزارش می‌دهد.
- متریک/ردیابی: OpenTelemetry Collector، پیکربندی Scrape در Prometheus، Provisioning داشبورد Grafana، Alertmanager و blackbox در Compose؛ Terraform فضای کاری AMP، قوانین هشدار، موضوع‌های SNS و Sidecar ADOT را می‌سازد.
- فرایندهای پایدار: Outbox Relay، Outbox ایمیل، Hosted Service پاک‌سازی عکس فروشنده، اسکریپت‌های Backup/Restore/Verify و Runbookهای PITR.
- Runbookها: [On-call](docs/operations/runbooks/on-call.md)، [CI/CD](docs/operations/runbooks/ci-cd.md)، [تسک مایگریشن](docs/operations/runbooks/migration-job.md)، [بازیابی دیتابیس](docs/operations/runbooks/database-restore.md)، [PostgreSQL محلی](docs/operations/runbooks/local-postgres-native.md)، [استقرار ابری](docs/operations/runbooks/cloud-deploy.md).

---

<a id="fa-10"></a>

## ۱۰. مستندسازی

مستندات بخشی از محصول است: تصمیم‌ها، امنیت، عملیات و وضعیت پروژه همگی مکتوب شده‌اند.

- [فهرست مستندات](docs/README.md)
- [Architecture Decision Records](docs/adr/README.md)
- [ماتریس واقعیت](docs/roadmap/reality-matrix.md) و [آمادگی G1](docs/dod/g1-readiness.md)
- [کاتالوگ تجربهٔ وب Premium](docs/roadmap/premium-web-experience-upgrade.md) و [نقشه راه جامع](docs/roadmap/premium-web-experience-master-roadmap.md)
- [Definition of Done](docs/definition-of-done.md)، [Risk Register](docs/risk-register.md)
- [Brand Book](docs/brand/brand-book.md)، [تم‌ها](docs/brand/themes.md)، [Design Tokens](docs/brand/design-tokens.md)، [لوگو](docs/brand/logo.md)، [چاپ](docs/brand/print.md)
- [سیاست امنیتی](docs/security/security-policy.md)، [مدل تهدید](docs/security/threat-model.md)، [گیت‌های کیفیت](docs/security/quality-gates.md)، [ماتریس مجوز](docs/security/permission-matrix.md)، [مدیریت Secret](docs/security/secrets-management.md)
- [کیفیت فرانت‌اند](docs/engineering/frontend-quality.md)، [گزارش‌های کیفیت](docs/quality/README.md)
- [آمادگی انتشار عملیات](docs/operations/launch-readiness.md)، [Runbookها](docs/operations/runbooks/first-ten.md)، [استقرار ابری](docs/operations/runbooks/cloud-deploy.md)، [CI/CD](docs/operations/runbooks/ci-cd.md)، [تسک مایگریشن](docs/operations/runbooks/migration-job.md)
- [زیرساخت به‌صورت کد](infra/README.md)، [خط لولهٔ داده](data/README.md)
- [Manifest کاورها](docs/covers/manifest.json)

---

<a id="fa-11"></a>

## ۱۱. شروع کار

### ۱۱.۱ پیش‌نیازها

| ابزار | نسخه / توضیح |
|---|---|
| .NET SDK | 10.0.101 (پین‌شده در `global.json`) |
| Node.js | ۲۲ یا بالاتر |
| pnpm | 9.12.0 (`packageManager` مخزن) |
| PostgreSQL | ۱۷ — کلاستر پرتابل محلی (مسیر ویندوز `pnpm db:pg:setup`) یا Docker Compose؛ برای فرانت‌اند فقط-Mock اختیاری است |
| Playwright Chromium | لازم برای مجموعه‌های کیفیت و تولید کاور (`pnpm --dir src/Clients/web exec playwright install chromium`) |
| Docker / WSL | اختیاری؛ برای استک کامل Compose، MinIO، Redis و کانتینرهای رصدپذیری |

### ۱۱.۲ مسیر پیشنهادی محلی (ویندوز، بدون Docker)

یک متغیر مشترک `VELORA_DB_URL` همهٔ ماژول‌ها و ابزارهای `tools/db/*` را به یک دیتابیس وصل می‌کند. اسکریپت زیر کلاستر پرتابل PostgreSQL را بالا می‌آورد، منتظر آمادگی می‌ماند، متغیرها را ست می‌کند و API را اجرا می‌کند (مایگریشن و Seed در Development خودکار است):

```powershell
# یک‌بار: نصب کلاستر پرتابل PostgreSQL (F:\pg)؛ جزئیات در Runbook
pnpm db:pg:setup

# هر بار: دیتابیس + متغیرها + API روی http://127.0.0.1:5080
pnpm dev:up

# فرانت‌اند با Mock (MSW) — نیازی به بک‌اند ندارد
pnpm install
$env:VITE_ENABLE_MOCKS = 'true'
pnpm web:dev
```

- Runbook کلاستر پرتابل: [`docs/operations/runbooks/local-postgres-native.md`](docs/operations/runbooks/local-postgres-native.md). پورت پیش‌فرض `55432` است چون سرویس ویندوزی `postgresql-x64-*` اغلب `5432` را اشغال می‌کند.
- Mailpit پرتابل (اختیاری): `pnpm mailpit:setup` سپس `pnpm mailpit:start` (SMTP روی `127.0.0.1:1025`، UI/API روی `http://127.0.0.1:8025`) یا `pnpm dev:up -- -WithMailpit`. جزئیات: [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- سرور توسعهٔ فرانت‌اند با `pnpm web:dev`: `http://127.0.0.1:5173/`.

### ۱۱.۳ مسیر Docker (اختیاری)

```powershell
# ۱) دیتابیس و کش
docker compose up -d db cache

# ۲) بک‌اند (مایگریشن و Seed در Development خودکار اجرا می‌شود)
dotnet run --project src/Host/Velora.Api

# یا کل استک در کانتینر (API + وب پشت nginx روی http://localhost:8080)
# ایمیج وب خروجی Prerender‌شده را سرو می‌کند؛ ابتدا با API در حال اجرا:
#   $env:Seo__BaseUrl = 'https://velora.example'
#   pnpm --dir src/Clients/web run build:ssg
docker compose --profile app up --build
```

Endpointها و پورت‌های پیش‌فرض:

- API: `http://localhost:5080` — OpenAPI در `/openapi/v1.json`، سلامت در `/health/live` و `/health/ready`.
- وب (توسعهٔ Vite): `http://localhost:5173`؛ وب Compose پشت nginx: `http://localhost:8080`.
- PostgreSQL: پرتابل `127.0.0.1:55432`؛ Docker `localhost:5432` / دیتابیس `velora` / کاربر `velora` / رمز `velora_dev`.
- Redis: `localhost:6379`؛ سبد خرید در Compose از Redis استفاده می‌کند و در قطعی به in-process برمی‌گردد (`/health/ready` وضعیت `Degraded` را گزارش می‌دهد).
- MinIO: API روی `localhost:9000`، کنسول روی `localhost:9001`؛ `minio-init` باکت `velora-media` را می‌سازد و فقط `processed/*` ناشناس‌خوان است و قرنطینه خصوصی می‌ماند.
- رصدپذیری (Compose): Prometheus `http://localhost:9090`، Alertmanager `http://localhost:9093`، blackbox `http://localhost:9115`، متریک Collector روی `8889`، OTLP روی `4317/4318` و Grafana روی `http://localhost:3000` در صورت فعال بودن. Alertmanager فقط Sink محلی و بدون Receiver واقعی Paging/Email است.
- فرانت‌اند به‌صورت پیش‌فرض از API واقعی استفاده می‌کند (`VITE_ENABLE_MOCKS=false`؛ پروکسی Vite به `localhost:5080` می‌رود). برای استفاده از Fixtureهای MSW بدون بک‌اند، در حالت توسعه `VITE_ENABLE_MOCKS=true` تنظیم کنید.

دیتابیس با locale غیر-C (`C.UTF-8`)، افزونه‌های `pg_trgm`، `unaccent`، `citext`، `pgcrypto` و Schemaهای ماژول (`infra`، `catalog`، `identity`، `media`، `commerce`، `reporting`) Bootstrap می‌شود؛ Init در صورت اشتباه بودن locale عمداً Fail می‌شود.

### ۱۱.۴ خط لولهٔ داده

۱. داده را با [`data/vehicle-intake.template.csv`](data/vehicle-intake.template.csv) یا JSON مطابق [`data/vehicle-intake.schema.json`](data/vehicle-intake.schema.json) آماده کنید.
۲. `pnpm data:validate` — خطاها و هشدارها را برطرف کنید.
۳. `pnpm data:normalize` و سپس `pnpm data:build` — Seed و Fixtureهای MSW ساخته می‌شوند.
۴. تصاویر را با `node tools/vehicle-data/scripts/image-manifest.mjs <dir>` فهرست کنید تا نام فارسی، ابعاد و SHA-256 ثبت شود.
۵. راهنمای کامل: [`data/README.md`](data/README.md).

### ۱۱.۵ Build برای SSR/Prerender

```powershell
# نیازمند API در حال اجرا با Seo__BaseUrl برابر SITE_ORIGIN (پیش‌فرض https://velora.example)
$env:Seo__BaseUrl = 'https://velora.example'
pnpm --dir src/Clients/web run build:ssg   # Prerender دوزبانه از دادهٔ واقعی API
pnpm ssr:check                             # بازرسی HTML، JSON-LD، Payload، Sitemap
pnpm --dir src/Clients/web run preview:ssg # پیش‌نمایش روی http://127.0.0.1:4173
node src/Clients/web/scripts/verify-ssr.mjs
```

nginx تولیدی (`docker/nginx/nginx.conf`) و Dockerfile وب فقط خروجی Prerender‌شدهٔ `dist` را سرو می‌کنند و برای مسیرهای غیرپیش‌رندر به `app-shell.html` برمی‌گردند.

### ۱۱.۶ بازتولید کاورها و پوسترها

```powershell
pnpm install
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

خروجی‌ها: نمایش منتخب صفحهٔ اصلی در `docs/covers/velora-home-showcase.webp` (در صورت وجود حفظ می‌شود؛ برای بازسازی از رابط زنده ابتدا آن را حذف کنید)، ۲۹ کاور صفحهٔ مبتنی بر رابط واقعی در `docs/covers/pages/` (۲۸ مسیر + حالت Checkout)، ۴۲ پوستر تم مبتنی بر رابط واقعی در `docs/covers/themes/`، چهار ورق گالری در `docs/covers/gallery/` و `docs/covers/manifest.json`. تولیدکننده یک سرور Vite جداگانه با MSW روی پورت اختصاصی بالا می‌آورد، خروجی‌های صفحات، تم‌ها و گالری‌ها را پاک و بازتولید می‌کند، تصویر منتخب بالای پروژه را در صورت وجود حفظ می‌کند و رابط واقعی را با Playwright ثبت و سپس با Sharp به WebP تبدیل می‌کند.

### دستورهای صحت‌سنجی

```powershell
# .NET
dotnet build Velora.slnx
dotnet test tests/Velora.UnitTests
dotnet test tests/Velora.Architecture.Tests

# تست‌های Integration به PostgreSQL نیاز دارند (پورت پرتابل 55432 نمایش داده شده)
$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
dotnet test tests/Velora.IntegrationTests

# داده
pnpm data:validate
pnpm data:normalize
pnpm data:build

# وب
pnpm --dir src/Clients/web run typecheck
pnpm web:lint
pnpm --dir src/Clients/web run lint:css
pnpm lint:i18n
pnpm lint:forbidden
pnpm web:build
pnpm web:size
pnpm web:quality
pnpm web:quality:visual
pnpm web:quality:storybook
pnpm web:quality:pwa

# کیفیت ایستا، امنیت و سیاست‌ها
pnpm quality:test
pnpm security:ci
pnpm security:terraform
pnpm security:policy
pnpm security:headers
pnpm security:runtime
pnpm security:observability
pnpm release:preflight
pnpm link-check

# دیتابیس و عملیات
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
pnpm db:backup
pnpm db:verify

# OpenAPI (API در حال اجرا در Development)
pnpm openapi:export
pnpm openapi:check
```

---

<a id="fa-12"></a>

## ۱۲. وضعیت پروژه

### آنچه تأیید شده است

- کد، تست، گارد ایستا و مستندات برای قابلیت‌های بالا وجود دارد.
- تأیید محلی در این درخت کاری: `quality:test` ‏۱۴۴/۱۴۴، `db:test` ‏۴۲/۴۲، `.NET` Unit ‏۷۳۶/۷۳۶، Architecture ‏۱۵/۱۵، Integration روی PostgreSQL ‏۱۸۲/۱۸۲، کیفیت Playwright وب ‏۶۰۴/۶۰۴، Typecheck وب، Build تولیدی وب و بودجهٔ حجم، `lint:i18n`، `lint:forbidden`، `security:ci`، `security:terraform`، `security:runtime`، `security:observability` و Link-Check سبز است. بررسی قرارداد OpenAPI در برابر API در حال اجرا نیز بدون Drift (۱۷۲ مسیر) است.
- اجراهای محلی قبلی ثبت‌شده در مخزن (تاریخی) شامل مجموعهٔ کامل کیفیت Playwright (۵۶۲/۵۶۲ روی Commit قدیمی‌تر)، E2E زندهٔ محلی (۶۵/۶۵ روی Commit قدیمی‌تر)، Lighthouse ‏۲۸/۲۸ محلی روی Commit قدیمی‌تر و تست‌های هدفمند Integration API روی PostgreSQL است.
- ماتریس واقعیت (به‌روزرسانی ۲۰۲۶-۱۲-۳۱) از ۱۲۷ قابلیت کاتالوگ‌شده این وضعیت را ثبت می‌کند: **۳۵ موجود، ۳۸ جزئی، ۲۹ نیست، ۱۸ تعویق، ۷ نامنطبق**؛ از ۲۰ ایدهٔ ردیابی‌شده: **۸ موجود، ۹ جزئی، ۳ نیست**. این‌ها ارزیابی شواهد کد/تست/مستند هستند، نه تأیید CI یا Staging.

### آنچه تأیید نشده یا انجام نشده است

- **داده:** ۲۹ خودرو و ۱۳ برند نمونه، رسانه‌ها و قیمت‌های نمونه. دادهٔ واقعی خودرو، عکس، مجوز رسانه و قیمت تأییدشده هنوز لازم است.
- **پرداخت:** هیچ PSP/Escrow زنده‌ای متصل نیست؛ Stripe Sandbox، بررسی حقوقی و دامنهٔ PCI تأییدنشده‌اند.
- **Runtime ابری:** Terraform از نظر `fmt`/`init`/`validate` و تست‌های سیاست ایستا سبز است، اما `plan`/`apply`/Drift واقعی روی AWS با Remote State، OIDC، اجرای ECS/ECR/EFS/RDS/S3/CloudFront/ElastiCache، تسک‌های مایگریشن و Backup/PITR تأییدنشده‌اند. Docker/WSL در محیط محلی در دسترس نبود، بنابراین کانتینرهای رصدپذیری Compose فقط ایستا بررسی شده‌اند.
- **CI/Staging:** مخزن عمومی جدید هنوز GitHub Actions را روی این HEAD اجرا نکرده است؛ Lighthouse، بار کالیبره k6، ZAP/DAST، Pen-Test و شواهد Release Gate روی Staging/Production تأییدنشده‌اند.
- **دستگاه/فناوری کمکی:** صفحه‌خوان واقعی، دستگاه واقعی موبایل، Firefox و Safari تأییدنشده‌اند؛ Visual Regression مبنای محلی ویندوز/Chromium دارد.
- **ایمیل:** جریان SMTP محلی با Mailpit وجود دارد؛ SMTP واقعی، SPF، DKIM، DMARC و Deliverability تأییدنشده‌اند.
- **معوق/پرچم‌دار:** Passkey/WebAuthn، Realtime SSE، جست‌وجوی معنایی هیبرید، دستیار هوشمند، 3D/AR/Configurator، افکت‌های سنگین حرکت و Analytics حریم‌محور معوق یا پیش‌فرض خاموش پشت پرچم‌اند.
- **مالکان:** مالکان Go/No-Go برای Security، Legal/Compliance و Finance/Payments هنوز تعیین نشده‌اند.

---

<a id="fa-13"></a>

## ۱۳. سخن پایانی، شعار و مجوز

VELORA فراتر از یک وب‌سایت خودرو است؛ تلاشی است برای آوردن **اعتماد، شفافیت و انضباط مهندسی** به یکی از تصمیم‌های مهم زندگی. هر لایهٔ آن، از نخستین پیکسل تا آخرین اسکریپت استقرار، با همین هدف ساخته شده است.

<div align="center">

> ### VELORA
> ## ماشین، انتخاب مطمئن

</div>

**سازنده و مالک:** محمد آتش (Mohammad Atash) · [@MFCAtash](https://github.com/MFCAtash)

**Copyright © 2026 Mohammad Atash. All rights reserved.**

این پروژه برای مشاهده عمومی است، اما **اختصاصی** است و متن‌باز نیست. کد منبع، طراحی، برند، کاورها و مستندات منحصراً متعلق به محمد آتش است. هرگونه کپی، تغییر، بازتوزیع یا استفادهٔ تجاری بدون اجازهٔ کتبی ممنوع است. [LICENSE](LICENSE) و [SECURITY.md](SECURITY.md) را ببینید.
