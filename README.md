## Static Interactivity

Static Interactivity offloads dynamic WordPress features to [Supabase](https://supabase.com/), a PostgreSQL-based BaaS. When your WordPress site is exported to static HTML (e.g. with [Simply Static](https://wordpress.org/plugins/simply-static/)), visitors still get full-text search and threaded comments powered by direct client-side calls to Supabase.

The plugin replaces the WordPress native search and comment blocks with custom web components (`<dmsi-search>` and `<dmsi-comments>`) that query Supabase directly from the browser. No page reloads needed.

### Features

- **Supabase Full-Text Search** — PostgreSQL `tsvector` with weighted title/excerpt, prefix matching, pagination. `post_type` and `category_name` in the address narrow the results.
- **Search Suggestions** — Show recent posts when no results are found.
- **Custom Search Slug** — Configurable URL (default `/search/`) backed by a real WordPress page.
- **Live Comments** — Visitors read and submit comments directly via Supabase REST API.
- **Comment Template** — Uses the active theme's comment block HTML, extracted at render time.
- **Bidirectional Comment Sync** — Daily cron + manual sync keeps WordPress and Supabase in sync. Comments on password-protected posts stay in WordPress; a manual sync removes any already in Supabase.
- **Status Sync** — Approve, hold, spam, or trash from WordPress admin; status updates propagate to Supabase.
- **Post Sync** — Published posts are pushed to the search index on save (async, non-blocking). Password-protected posts are never indexed.
- **Static Site Ready** — All dynamic operations happen client-side; no PHP required after export.
- **No Framework Runtime** — Vanilla web components, zero JavaScript framework overhead.

## Requirements

- WordPress 6.9+
- PHP 8.1+
- A [Supabase](https://supabase.com/) project (free tier works)

## Installation

1. Upload the `wp-static-interactivity` folder to `/wp-content/plugins/`.
2. Activate the plugin via **Plugins**.
3. Go to **Settings > Static Interactivity**.
4. Enter your Supabase project URL, anon (publishable) key, and service_role (secret) key.
5. Run the SQL shown under **Database Schema** in the Supabase SQL Editor.
6. Create a WordPress page with the slug matching your configured search slug (default: `search`).

## Setup Guide

### 1. Supabase Tables

After saving your keys, open **Settings > Static Interactivity**. The **Database Schema** section shows the SQL to run in the Supabase SQL Editor. Run it, then reload the page.

After a plugin update, the same section shows any new SQL. The migrations live in `include/migrations/`.

### 2. Supabase Keys

- **Publishable Key** — The anon/public key from your Supabase project (Settings > API). Sent to the browser.
- **Secret Key** — The `service_role` key. Kept server-side. Used for sync operations that bypass RLS.

### 3. Search Page

Create a standard WordPress page with the slug you configure (default: `search`). The page can be empty. The plugin overrides its template to `search.php` and replaces the main query block with the search web component.

## Configuration

Navigate to **Settings > Static Interactivity**.

| Setting | Description |
|---|---|
| Supabase URL | Your Supabase project URL (e.g. `https://xxxxx.supabase.co`) |
| Supabase Publishable Key | Anon key sent to the frontend for client-side Supabase queries |
| Supabase Secret Key | Service role key used server-side for write operations |
| Search Slug | URL slug for the search page (must match an existing WordPress page) |
| Search Suggestions | Show recent posts when a search yields no results |

### Admin Tools

- **Replace All Search Data** — Clears and rebuilds the entire search index.
- **Test Connection** — Verifies Supabase connectivity and table existence.
- **Check Health** — Compares WordPress post count vs Supabase row count.
- **Sync Comments Now** — Two-phase sync: push WP comments to Supabase, pull new Supabase comments into WP.

## Frontend Web Components

### `<dmsi-search>`

Rendered on the search results page. Features:
- Full-text search with PostgreSQL `fts` query
- Pagination with Previous/Next buttons
- Featured images, titles, excerpts rendered using the theme's post template HTML
- Search suggestions on no results (optional)
- Auto-populates the search input from query parameters

### `<dmsi-comments>`

Rendered on singular posts where comments are open. Features:
- Loads approved comments from Supabase ordered by date
- Renders comments using the theme's comment block HTML (extracted at render time)
- Avatar images via Gravatar (SHA-256 hashed email)
- Load More pagination
- Inline comment submission (status: pending)
- No page reload for any operation

## Extending

Themes and plugins can change what is indexed and how results and comments look.

### PHP filters

| Filter | Value | Extra arguments |
|---|---|---|
| `dm_si_search_index_row` | Row written to `search_index`. New keys need matching columns. | `WP_Post $post` |
| `dm_si_search_template_html` | Markup copied for each search result | `array $block` |
| `dm_si_comments_template_html` | Markup copied for the comments | `int $post_id` |
| `dm_si_client_settings` | Settings printed for the browser. Public, so no secrets. | |

### Browser events

Events bubble to `document`. Module and deferred scripts can listen at their top level. For a cancelable event, `event.preventDefault()` stops the plugin's default output so you can write your own into `detail.container` (or `detail.element`).

| Event | `event.detail` | Cancelable |
|---|---|---|
| `dmsi:search:title` | `query`, `element` | yes |
| `dmsi:search:loading` | `container` | yes |
| `dmsi:search:item` (suggestions too) | `item`, `result` | no |
| `dmsi:search:results` | `query`, `results`, `total`, `page`, `container` | no |
| `dmsi:search:empty` | `query` (empty when nothing was searched), `container` | yes |
| `dmsi:search:error` | `message`, `container` | yes |
| `dmsi:comments:loading` | `container` | yes |
| `dmsi:comments:item` | `item`, `comment` | no |
| `dmsi:comments:render` | `comments` (the batch just added), `total`, `container` | no |
| `dmsi:comments:error` | `message`, `container` | yes |

```js
document.addEventListener( 'dmsi:search:item', ( { detail } ) => {
	detail.item.dataset.postId = detail.result.post_id;
} );
```

## Development

### Build
```bash
npm install
npm run build
```

### Dev server (hot reload)
```bash
npm start
```

### Linting
```bash
npm run lint:js        # ESLint
npm run lint:css       # Stylelint
npm run lint:php       # PHPCS
```

### Type checking
```bash
npm run type-check     # PHPStan
```

### Tests
```bash
npm run test:js        # Vitest
npm run test:php       # Pest PHP
```

### Project structure
```
assets/
├── src/
│   ├── js/
│   │   ├── main.ts           # Search redirect logic
│   │   ├── search.ts         # <dmsi-search> web component
│   │   ├── comments.ts       # <dmsi-comments> web component
│   │   └── admin-sync.ts     # Admin sync AJAX interactions
│   └── css/
│       └── main.scss
include/
├── helpers/
│   └── autoloader.php        # PSR-4-like autoloader
├── traits/
│   └── trait-singleton.php   # Singleton pattern
└── classes/
    ├── class-plugin.php      # Plugin bootstrap
    ├── class-assets.php      # Script/style enqueuing
    ├── class-options.php     # Centralized option accessor
    ├── class-schema.php      # Database schema versioning
    ├── class-settings.php    # Admin settings page + AJAX handlers
    ├── class-search.php      # Search sync + frontend logic
    ├── class-comments.php    # Comments sync + frontend logic
    └── class-supabase-api.php # Supabase REST client
```

## How It Works

### Search

1. When a post is saved, an async cron event pushes it to Supabase `search_index`.
2. On the search page, the `core/query` block is replaced with `<dmsi-search>`.
3. The JS component executes a full-text search via Supabase REST API using `fts` on the `search_vector` column.
4. Results are rendered by cloning the theme's post template HTML from a `<template>` element.
5. Search uses PostgreSQL's `simple` dictionary (no stop-word filtering) so common terms like "About" are indexed.

### Comments

1. On singular posts with open comments, `core/comments` (and related blocks) are replaced with `<dmsi-comments>`.
2. The theme's actual comment block is rendered with one comment to capture its HTML, which is stored in `window.dmSiCommentTemplate` as a JSON string in `wp_footer`.
3. The JS component fetches approved comments from Supabase and populates the template.
4. Comment submission POSTs directly to Supabase with `status: 'pending'`.
5. A daily cron syncs new Supabase comments into WordPress. Manual sync is also available.

### Static Site Compatibility

- No rewrite rules — uses a real WordPress page for search.
- All dynamic data (comments, search results) is fetched client-side.
- Template HTML is extracted during WordPress rendering and passed to JS via `wp_footer` JSON, avoiding issues with downstream HTML encoding that would break `<template>` elements.
- Comments block is disabled when `comments_open()` returns false — no superfluous JavaScript.

## Changelog

### 1.0.0
- Initial release.
