  # Juniors — Food Cost

A standalone **food-cost & menu-engineering web app** for Juniors, built to match
the look and feel of the Juniors Inventory app. Everything runs in the browser and
saves to `localStorage` — no server, no accounts, no build step.

Open `index.html` (or the published GitHub Pages URL) and you get a full app with a
sidebar, light/dark theme, and an **Excel upload**: drop in `Juniors_Food_Cost.xlsx`
and the whole app populates automatically.

## Files

| Path | What it is |
|------|------------|
| `index.html` | App shell (markup + script/stylesheet tags) |
| `css/base.css` | Theme, layout, shared components |
| `css/features.css` | Cloud, roles, alerts, matrix, sandbox, Ask, notifications |
| `js/core/` | Shared helpers: utils, state, food-cost math, router |
| `js/views/` | One file per screen (dashboard, menu, recipes, …) |
| `js/modals.js` | Menu-item & ingredient editors |
| `js/import-export.js` | Excel/CSV import, JSON backup, CSV export |
| `js/cloud.js` | Supabase sync, auth, RBAC |
| `js/ask.js` | Ask JR,S assistant |
| `js/chrome.js` / `js/notifications.js` / `js/app.js` | Theme/sidebar, bell + PWA, boot |
| `manifest.json`, `icon.svg`, `sw.js` | PWA manifest, icon and offline service worker |
| `Juniors_Food_Cost.xlsx` | Source workbook (Ingredients · Recipes · Food Cost) |

Still no build step — open `index.html` (or deploy the folder as static files).

## Screens

- **Dashboard** — **Smart Insights** (plain-language, prioritized: items over target,
  price rises, waste, matrix Dogs/Plowhorses, top performer — each clickable) plus KPI
  tiles and charts: Food Cost % vs the target line, cost by category, profit margin per item.
- **Ask Juniors** — a floating chat assistant (bottom-right) that answers questions from
  your live data ("what's over target?", "most profitable?", "best sellers?", "where does
  my money go?", "any price rises?", "waste?", "find <item>"). Runs entirely in the browser
  — no API key, no cost, XSS-safe (your text is escaped).
- **Menu Items** — sortable table of cost, price, food-cost %, margin, markup and
  status; click a row to open the recipe editor.
- **Recipes** — every menu item broken down line-by-line, with live line costs.
- **Ingredients** — pack size, pack price and derived unit cost per item (add/edit/delete).
- **Categories** — where the food cost is spent, by ingredient category.
- **Suppliers** — ingredients grouped by supplier with pack-value spend and price-rise flags; a supplier field on each ingredient; CSV export.
- **🔔 Notifications** (top bar) — an unread badge and dropdown of current alerts (over target, price rises, waste); **⬇️ Install** button to add the app to a home screen (PWA).
- **Reports** — menu-performance summaries plus a **Menu Engineering Matrix** (2×2 Stars / Plowhorses / Puzzles / Dogs by popularity vs margin), with CSV export and Print / Save-PDF.
- **Alerts** — items over target, missing prices/costs, unknown recipe ingredients, **and supplier price rises ≥ 5%** vs the previous pack price; nav badge + CSV export.
- **Stock & Variance** — Theoretical (recipe qty × units sold) vs Actual (begin + purchases − ending) consumption per ingredient, highlighting loss/waste value; CSV export.
- **Recipes** — inline click-to-edit quantity and unit cost, plus a **What-if Sandbox** to test price/portion changes on total menu profitability without saving.
- **History** — a log of every data change (who, what, when), exportable.
- **Team** *(admin)* — invite members and set roles; export the member list.
- **Roles & Permissions** *(admin)* — built-in admin/editor/viewer plus **custom roles** with per-section View / Edit / No-access.
- **Audit** *(admin)* — security and admin activity (sign-ins, role changes), exportable.
- **Import Excel** — drag-and-drop `.xlsx` / `.csv`, read entirely in your browser.
- **Settings** — target food-cost %, watch band, currency, and JSON backup/restore.

Every table (Menu, Ingredients, Recipes, Team, Reports, Alerts, History, Audit) has a
one-click **Export CSV** button.

## Importing the workbook

The Excel reader is built in — no external libraries. It reads the three sheets by
name (**Ingredients**, **Recipes**, **Food Cost**), matches columns by their headers,
and loads ingredients, recipes, selling prices and your target %. Parsing happens
locally in the browser using the native `DecompressionStream` API (Chrome/Edge/Safari/
Firefox); nothing is uploaded anywhere. You can also **Load sample menu** to explore
the app with the Juniors data baked in.

## How food cost is calculated

1. **Ingredients** — unit cost = pack price ÷ pack quantity; a **Yield %** field accounts
   for prep waste (usable cost = unit cost ÷ yield), so recipe costs stay accurate.
2. **Recipes** — line cost = quantity × usable unit cost; item food cost = sum of lines.
3. **Food Cost** — food cost % = food cost ÷ selling price; margin = price − cost;
   markup = price ÷ cost. Items at or below the target are *on target*, up to the
   watch band are *watch*, and above are *too high*.

All prices are in **QR** (Qatari Riyal), configurable in Settings.

## Cloud database (Supabase) — invite-only, with roles

By default the app is offline and saves to this browser only. To share your data
across devices with **strong, invite-only security** (the same model as Juniors
Inventory), connect a **Supabase** database:

1. Create a free project at supabase.com.
2. **Authentication → Providers → Email** → enable it, and turn **off** "Allow new
   users to sign up" (invite-only). Turn off "Confirm email" for quick setup.
3. **SQL Editor** → run the snippet the app gives you (Cloud button → *First-time setup*).
   It creates the data table, a `foodcost_roles` table, and row-level-security rules.
4. **Project Settings → API** → copy the **Project URL** and **anon public** key.
5. In the app, click **Cloud** (top bar), paste both, keep *Require login* ticked, **Connect**.
6. Create your own login in **Authentication → Users → Add user**. The **first person
   to sign in becomes admin**.
7. As admin, open the **Team** page to add teammates' emails and set each to
   **admin / editor / viewer**.

### Roles

| Role | Can do |
|------|--------|
| **Admin** | Everything, plus manage the Team and the database connection |
| **Editor** | View and edit menu, recipes, ingredients, settings, imports |
| **Viewer** | View only — every add/edit/delete control is hidden |

Security is **enforced by the database**, not just the UI: Supabase row-level-security
policies (created by the setup SQL) allow only admins/editors to write the data, and only
admins to change roles — a viewer can't bypass it even by crafting requests. Cloud/DB
settings are hidden from everyone except admins, and there is no self-service sign-up.

The whole app state (ingredients, recipes, menu, settings) syncs to a single row and
auto-saves on every change. Use **Copy connection link** to onboard another device without
pasting the URL/key. All requests go straight from the browser to your own Supabase
project — no third-party server in between.

## Security model

Authorization is **enforced by the database**, not just the UI:

- **Row-Level Security** on `foodcost` and `foodcost_roles` (created by the setup SQL).
  A `security definer` helper `fc_role()` reads the caller's role from their JWT email:
  - `foodcost` **read** requires a role (`fc_role() <> 'none'`); **write** is denied to
    `viewer`/no-role — a viewer cannot write even by calling the API directly.
  - `foodcost_roles` **write** is admin-only (bootstrap: the first user, when the table is
    empty) — a viewer **cannot escalate their own role**.
- The JavaScript role checks (`isAdmin()` etc.) only hide UI; the RLS above is the real
  boundary. **If you set up the database before this version, re-run the latest SQL**
  (Cloud → First-time setup → Copy SQL) so the role-enforced policies replace any earlier
  permissive ones.
- **Output escaping**: all user-supplied text (item/ingredient names, emails, categories,
  log entries) is HTML-escaped before rendering; currency and custom-role names are also
  restricted to a safe character set, so a malicious value in the shared database can't
  inject markup into another user's page.
- **HTTP security headers** (via `vercel.json`): a Content-Security-Policy that restricts
  scripts/styles to the app and network calls to the app + `*.supabase.co`, plus
  `X-Frame-Options: DENY` / `frame-ancestors 'none'` (clickjacking), `X-Content-Type-Options:
  nosniff`, `Referrer-Policy: no-referrer`, and a locked-down `Permissions-Policy`.
- Only the **anon public** key is used client-side (never the `service_role` key), and
  self-service sign-up carries no access until an admin assigns a role.

## Data & privacy

Offline, your data lives only in this browser (`localStorage`). Use **Settings → Export
backup** to save a JSON file, and **Restore backup** to load it on another device. When
connected to Supabase, your data lives in your own database, readable only by users you
invite and writable only by admins/editors.
