# Lesson 03: The frontend: what runs in the browser and how we built it

*Builds on Lesson 01 (the big picture). Today the "browser" box from that diagram becomes real code.*

## 1. What the browser actually runs

A browser understands exactly three languages:

| Language | Job | Python/Java analogy |
|---|---|---|
| **HTML** | structure: "a heading, a button, a list" | the *data structure* of the page (a tree) |
| **CSS** | looks: colours, spacing, layout | styling rules applied to that tree |
| **JavaScript** | behaviour: react to clicks, fetch data, change the tree | the "program" |

The page is a tree called the **DOM** (Document Object Model). Changing a page = changing that tree. Doing it by hand (`document.getElementById(...).textContent = ...`) gets messy fast. Frameworks exist to manage it.

## 2. React: UI as a function of data

**React** is a library with one big idea: *you describe what the screen should look like for the current data, and React updates the real DOM for you.*

- A **component** is a function that returns UI (**JSX**, which looks like HTML inside JavaScript/TypeScript).
  ```tsx
  function Greeting({ name }: { name: string }) { return <p>Hello {name}</p>; }
  ```
- **Props** = the function's arguments (`name`). **State** = data a component remembers between renders; when it changes, React re-runs the function and updates only what changed.
- **Hooks** (`useState`, `useQuery`, …) are functions starting with `use` that give a component memory or abilities. Rule (enforced by our ESLint plugin): call them only at the top level of a component, never inside `if`/loops.
- Components compose like functions: `HomePage` → `HealthStatus` → `Card` + `Button`.

Read `src/features/status/HealthStatus.tsx`: it's a plain function that looks at four situations (loading / error / ok / db down) and returns different UI for each. **Every screen you build will have those states**; designing them up front ("loading, empty, error") is a mark of professional work.

## 3. Vite: the dev server and bundler

Your source (TypeScript, JSX, modern imports) is not what browsers run. **Vite**:
- in development: serves your files instantly and refreshes the page when you save (*hot reload*);
- for production (`npm run build`): compiles, bundles and minifies everything into a few static files in `dist/`.

Open `apps/web/vite.config.ts`. Note the **proxy**:

```ts
proxy: { "/api": { target: "http://localhost:4000" } }
```

The browser loads the page from `localhost:5173` and calls `/api/...` on **the same address**; Vite quietly forwards those calls to the API on port 4000.

**Why?** Browsers enforce the **same-origin policy**: a page from origin A may not freely read responses from origin B (an *origin* = scheme + host + port; `:5173` and `:4000` are different origins). **CORS** is the opt-in mechanism servers use to relax that rule. With the proxy, the browser sees one origin, so there's nothing to relax, and, crucially for Stage 1, **login cookies work without special handling**.

## 4. Tailwind CSS and design tokens

Traditional CSS: write a class name, then a rule in another file. **Tailwind** gives you tiny single-purpose classes you combine directly in markup: `rounded-card border border-line bg-surface p-6`.

Open `src/styles/index.css`: the `@theme` block defines **design tokens**: named values (`--color-surface`, `--radius-card`) that become Tailwind classes (`bg-surface`, `rounded-card`). Why bother? **Consistency and one place to change.** Rebrand the app by editing 10 lines, not 300 files. Same idea as a `constants.h` / `Config` class, but for design.

## 5. Routing in a single-page app (SPA)

Classic sites: each URL = a different HTML file from the server. An **SPA** loads one page once, then JavaScript swaps the visible components based on the URL without reloading. **React Router** does the URL → component mapping (`src/routes/router.tsx`). `<Outlet />` in `AppShell` is the slot where the matching page appears, so the header stays while pages change. The `"*"` route catches unknown URLs → our "Page not found".

## 6. Server state vs UI state: TanStack Query

Two kinds of data live in a frontend:
- **UI state**: "is this menu open?" Lives in the component (`useState`).
- **Server state**: data that *belongs to the backend* and you only hold a copy of (the movie list, the health status). It can go stale, fail to load, need refreshing.

Managing server state by hand (loading flags, error flags, refetching, caching) is repetitive and bug-prone. **TanStack Query** does it: `useQuery({ queryKey, queryFn })` gives you `data`, `isPending`, `isError`, `refetch`, with caching. We wrap each in a small hook (`useHealthQuery`) and keep **query keys** in one object so invalidation never depends on a typo.

## 7. The API client: one door to the backend

All network calls go through `src/api/client.ts`. It:
1. builds the `/api/v1/...` URL,
2. sends cookies (`credentials: "include"`),
3. turns every failure into one `ApiError` shape (`status`, `code`, `message`, `requestId`),
4. **validates the success response with Zod** against the shared contract in `packages/contracts`.

Step 4 matters. TypeScript types vanish at runtime, so if the backend ever changed shape, the app would silently show garbage. With validation it fails loudly in one known place. This is also why we built `packages/contracts`: backend and frontend validate against the *same* schema.

Look at `health.ts`: a 503 from the health endpoint is a *meaningful answer* ("API up, DB down"), so we return it as data instead of an error. Deciding which failures are "normal results" and which are "errors" is real design work.

## 8. Accessibility isn't optional

Small things already in the code:
- **Skip link** ("Skip to content") for keyboard users; invisible until focused.
- **Landmarks** (`<header>`, `<main>`) so screen-reader users can jump around.
- `role="status"` so changes (like "API is up") are announced.
- The status **dot is decoration**; the *sentence* carries the meaning. Never use colour alone (colour-blind users, glare, grayscale).
- Global `:focus-visible` outline so keyboard focus is always visible.
- `prefers-reduced-motion`: `MotionConfig reducedMotion="user"` makes animations obey the OS setting.

## 9. Testing a UI

- **Vitest + jsdom**: jsdom is a fake browser running in Node, so tests are fast.
- **React Testing Library** queries the page *the way a user perceives it*: `getByRole("button", { name: "Try again" })`, not by CSS class. If a test can find your button by role and name, a screen reader probably can too. Tests double as an accessibility check.
- **MSW (Mock Service Worker)** fakes the *network*, not our functions. Our real client code runs untouched; only the answer from "the server" is scripted (`HttpResponse.error()` simulates a dead API). Mocking at the boundary means tests exercise nearly everything.
- `onUnhandledFrame: "error"` makes any unexpected request fail the test, so hidden network calls can't sneak in. (MSW 3 renamed this option from `onUnhandledRequest`; older tutorials still show the old name.)

## 10. Try it yourself

1. Run both servers (two terminal tabs): `npm run dev:api` and `npm run dev:web`. Open http://localhost:5173.
2. **Kill the API** (Ctrl+C in its tab) and watch the card. Click "Try again" while it's down, then restart the API and click again. That's the full error → recovery loop.
3. **Stop the database only** (`docker stop mythoshelf-db`): the message changes to "can't reach the database". Restart it: `docker start mythoshelf-db`.
4. Open browser **DevTools → Network** tab, reload, click the `health` request. Find the status code, response JSON, and the `X-Request-Id` header from Lesson 01.
5. In `src/styles/index.css`, change `--color-accent` to another hex colour. Save. Watch the whole app re-colour without a reload. That's design tokens working.
6. Press **Tab** on the page: the first stop should be the "Skip to content" link.
7. In DevTools, toggle **Rendering → Emulate prefers-reduced-motion** and reload: the fade-in disappears.
8. Read in this order: `main.tsx` → `routes/router.tsx` → `components/layout/AppShell.tsx` → `routes/HomePage.tsx` → `features/status/*` → `api/client.ts` → `api/client.test.ts`.

## 11. Check your understanding

1. What is an *origin*, and why does our dev setup use a proxy instead of CORS?
2. Name the difference between UI state and server state, with one example of each from a movie app.
3. Why do we validate API responses with Zod even though TypeScript already has types?
4. Why does the test use `getByRole("button", { name: "Try again" })` rather than a CSS class?
5. What are the four states `HealthStatus` must handle, and what would a user see if we forgot the error state?

## Glossary

**DOM**: the page as a tree · **Component**: function returning UI · **Props / State**: inputs / memory · **Hook**: `use...` function giving components abilities · **JSX**: HTML-like syntax in code · **SPA**: one page, swapped by JS · **Origin**: scheme+host+port · **CORS**: server opt-in to cross-origin reads · **Proxy**: forwards requests for you · **Design token**: named design value · **jsdom**: fake browser for tests · **MSW**: fakes the network in tests
