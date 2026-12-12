# InfraLens Web

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/raykavin/InfraLens/main/docs/images/logo-dark.svg">
  <img src="https://raw.githubusercontent.com/raykavin/InfraLens/main/docs/images/logo.svg" alt="InfraLens logo" width="420">
</picture>

[Platform](https://github.com/raykavin/InfraLens) | [API](https://github.com/raykavin/InfraLens-api) | [Server install](https://github.com/raykavin/InfraLens-deploy/blob/main/docker/README.md) | [Screenshots](https://github.com/raykavin/InfraLens#screenshots)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](tsconfig.app.json)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](vite.config.ts)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](src/index.css)
[![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white)](package.json)
[![Vitest](https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white)](src/test)
[![nginx](https://img.shields.io/badge/nginx-image-009639?logo=nginx&logoColor=white)](Dockerfile)

The web UI of [InfraLens](https://github.com/raykavin/InfraLens), a
single-page application for agentless monitoring of Linux servers. It reads
everything from the [InfraLens API](https://github.com/raykavin/InfraLens-api)
and updates live as the collector reports.

![Overview: servers, open alerts, containers, the servers that need attention and the resources under the most pressure](https://raw.githubusercontent.com/raykavin/InfraLens/main/docs/screenshots/overview.png)

> [!NOTE]
> The interface is only in Brazilian Portuguese for now.

## Screens

| Area | What it does |
| --- | --- |
| Overview | Customizable dashboard: fleet state, open alerts, containers, the servers that need attention, resource pressure, trends |
| Servers | Registration, host key trust, summary, 24-hour metrics, storage, Docker tab, per-server thresholds |
| Containers | Docker inventory across servers, health checks, usage, history and alert preferences (read-only) |
| SSH credentials and keys | Generate, import and rotate keys; install or remove them on one or many servers |
| Alerts and incidents | Open and resolved alerts and incidents, with details |
| Notifications | Rules, webhooks (with a test dialog) and the delivery history |
| Monitoring (NOC) | Wall of servers ordered by urgency, in cards or a table, plus the health of the platform itself; fullscreen keeps the screen awake |
| General settings | Global values, values in use and the audit trail |
| My account | SSO identity, preferences and browser push devices |
| Access | Profiles, permissions and the SSO roles that map to them |

Light and dark themes, a collapsible sidebar and view preferences that are
saved in the user's account.

## How it talks to the API

- All calls go through the client in `src/api/`, the only code that calls
  `fetch`. It sends `credentials: 'include'`, echoes the `csrf_token` cookie
  in `X-CSRF-Token` on mutating requests and parses the
  `{ success, message, data, errors }` envelope.
- Sign-in is the API's BFF session. The UI never handles tokens, only the
  HttpOnly session cookie. A 401 from any call means the session ended.
- Live updates come from `GET /api/v1/events` (SSE): an event only says
  what changed, and the UI re-reads it through REST. One stream is shared
  by all of a browser's tabs.
- Permissions from `GET /api/v1/auth/session` decide what to render. The
  API still enforces every permission.

## Development

Run it from the [platform repository](https://github.com/raykavin/InfraLens),
whose dev container provides Node.js 24 and pnpm. `make dev-local` starts
the API and the UI together.

To run the UI alone:

```sh
pnpm install
pnpm dev          # http://localhost:8080, proxies /api to http://localhost:3000
```

| Task | Command |
| --- | --- |
| Lint | `pnpm lint` |
| Type check | `pnpm typecheck` |
| Tests (Vitest + Testing Library) | `pnpm test` |
| Production build (`dist/`) | `pnpm build` |

`VITE_API_BASE_URL` sets the API origin. Leave it empty to use the same
origin, through the dev proxy or nginx. Every `VITE_*` value is embedded in
the public bundle, so never put a secret there.

### Layout

| Path | Content |
| --- | --- |
| `src/app/` | Shell: routing, layout, providers, error boundary |
| `src/features/<feature>/` | One business area: components, hooks, API functions and types |
| `src/components/` | Shared presentational components; `ui/` holds the shadcn/ui primitives |
| `src/hooks/` | Shared hooks (live events, preferences, theme, period) |
| `src/api/` | HTTP client, envelope and error types |
| `src/lib/` | Labels, formatters, status tones |
| `src/index.css` | Design tokens and utilities |
| `public/` | Favicon, web manifest and the push service worker |

## Docker image

`Dockerfile` builds the bundle with Node and serves it with nginx on port
80. nginx proxies `/api/` (including the SSE stream) to `${API_UPSTREAM}`,
which is filled in at startup. `VITE_API_BASE_URL` is a build argument.
For the full install, see
[InfraLens-deploy](https://github.com/raykavin/InfraLens-deploy).
