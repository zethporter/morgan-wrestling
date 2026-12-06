# Local development

Run the admin app against throwaway local databases, never the remote Turso ones.

## Prerequisites

- [Bun](https://bun.sh)
- A container runtime for the local libsql servers: **rootless `podman`**,
  a usable `docker`, or a `sqld` binary on your PATH (tried in that order).
  The `turso` CLI alone is not enough: `turso dev` shells out to `sqld`.

## First-time setup

```bash
bun install
bun run dev:setup        # start both DBs, migrate both, seed both
cp apps/admin/.dev.vars.example apps/admin/.dev.vars
bun run dev:admin        # http://localhost:3000
```

`dev:admin` starts the local databases if they aren't running, then the admin
app. Day to day it is the only command you need: the containers don't survive a
reboot, but the data in `.local/` does, so it just brings them back. Run
`dev:setup` again only after a `db:local:reset`.

Sign in at `http://localhost:3000` (use `localhost`, not `127.0.0.1`, so cookies
stay on one origin) with `admin@example.com` / `devpassword123`. Google sign-in
is unavailable locally. The other seeded users (all the same password) are
`manager@`, `coach@`, `contributor@`, `user@`, `guest@`, `banned@` and
`mustchange@example.com`.

Run the dev server with plain `bun run dev`, **not** `bun --bun run dev`: under
Bun's runtime the Cloudflare plugin can't reach workerd and the server fails to
start with `ECONNREFUSED`.

`apps/website` and `apps/calendar` have their own `.dev.vars.example`; copy it
the same way if you run them.

## Why `.dev.vars`

Wrangler and the Cloudflare Vite plugin read `.dev.vars` **instead of** `.env`
when it exists. Your `.env` / `.env.local` may hold production credentials, so
`.dev.vars` is what keeps the dev server pointed at `127.0.0.1`. Check the
server's first query hits the local DB after you create it, and restart the dev
server after editing it.

## Sign-in rate limit

Sign-in is limited to 5 attempts a minute per client IP, keyed on Cloudflare's
`cf-connecting-ip`. Locally there is no such header, so every request shares
one bucket: if you sign in repeatedly you'll see "Too many attempts" for up to a
minute. For scripted tests, send a distinct `cf-connecting-ip` header per client.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev:setup` | `db:local:up`, then `db:migrate:local`, then `db:seed:local` |
| `bun run db:local:up` / `down` / `status` | Start, stop, or check the two servers (auth `:8081`, app `:8080`) |
| `bun run db:local:reset` | Stop, delete `.local/`, start fresh (then run `db:migrate:local` and `db:seed:local`) |
| `bun run db:migrate:local [auth\|app]` | Apply drizzle migrations to the local DBs |
| `bun run db:seed:local [auth\|app]` | Idempotent seed; reruns never duplicate or overwrite |

Data lives in `.local/` (gitignored). If you delete it by hand under rootless
podman, use `podman unshare rm -rf .local`; the container writes files as a
mapped sub-uid that plain `rm` can't remove.

## Safety guarantees

- The migrate and seed runners build the child process environment themselves
  (local URL + dummy token only) and assert the target is `http://127.0.0.1` or
  `http://localhost`. Production `TURSO_*` values in your shell or `.env` files
  are never passed through, and a non-loopback URL aborts the run.
- `db:local:reset` only ever deletes `.local/`.
- To change the **auth schema**, edit `packages/auth/src/config.ts`, then
  `bun run --cwd packages/auth auth:generate` and `db:generate`, and test with
  `bun run db:migrate:local`. Applying to production is a separate, manual step.

Welcome to your new TanStack Start app! 

# Getting Started

To run this application:

```bash
bun install
bun --bun run dev
```

# Building For Production

To build this application for production:

```bash
bun --bun run build
```

## Testing

This project uses [Vitest](https://vitest.dev/) for testing. You can run the tests with:

```bash
bun --bun run test
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Uninstall the packages: `bun install @tailwindcss/vite tailwindcss -D`

## Linting & Formatting

This project uses [Biome](https://biomejs.dev/) for linting and formatting. The following scripts are available:


```bash
bun --bun run lint
bun --bun run format
bun --bun run check
```


## Deploy to Cloudflare Workers

This project uses the Cloudflare Vite plugin (configured in `vite.config.ts`) and `wrangler.jsonc`:

1. Install Wrangler: `npm install -g wrangler`
2. Authenticate: `wrangler login`
3. Deploy: `npx wrangler deploy`

For production env vars, run `wrangler secret put MY_VAR` for each secret listed in `.env.example`. Public (non-secret) vars go in `wrangler.jsonc` under `vars`.

KV, D1, R2, and Durable Object bindings are configured in `wrangler.jsonc` — see https://developers.cloudflare.com/workers/wrangler/configuration/.


## Shadcn

Add components using the latest version of [Shadcn](https://ui.shadcn.com/).

```bash
pnpm dlx shadcn@latest add button
```


## T3Env

- You can use T3Env to add type safety to your environment variables.
- Add Environment variables to the `src/env.mjs` file.
- Use the environment variables in your code.

### Usage

```ts
import { env } from "#/env";

console.log(env.VITE_APP_TITLE);
```





## Setting up Better Auth

1. Generate and set the `BETTER_AUTH_SECRET` environment variable in your `.env.local`:

   ```bash
   bunx --bun @better-auth/cli secret
   ```

2. Visit the [Better Auth documentation](https://www.better-auth.com) to unlock the full potential of authentication in your app.

### Adding a Database (Optional)

Better Auth can work in stateless mode, but to persist user data, add a database:

```typescript
// src/lib/auth.ts
import { betterAuth } from "better-auth";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
  }),
  // ... rest of config
});
```

Then run migrations:

```bash
bunx --bun @better-auth/cli migrate
```



## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from "@tanstack/react-router";
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to="/about">About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'My App' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to="/">Home</Link>
            <Link to="/about">About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start'

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString()
})

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('')
  
  useEffect(() => {
    getServerTime().then(setTime)
  }, [])
  
  return <div>Server time: {time}</div>
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
})
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people')
    return response.json()
  },
  component: PeopleComponent,
})

function PeopleComponent() {
  const data = Route.useLoaderData()
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  )
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).

# Demo files

Files prefixed with `demo` can be safely deleted. They are there to provide a starting point for you to play around with the features you've installed.

# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).
