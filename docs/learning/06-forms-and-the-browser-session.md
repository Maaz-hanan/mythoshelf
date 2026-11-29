# Lesson 06: Forms, validation and the browser session

*Builds on Lessons 03 (frontend) and 04-05 (auth backend). Status: the code is written but **not yet verified**; run the tests and read them next to this text.*

## 1. The big picture: who knows what

After login the **server** knows who you are (a row in `UserSession`). The **browser** holds two things:

| Thing | Where | Who can read it |
|---|---|---|
| Session cookie `mythoshelf_sid` | browser cookie jar, `HttpOnly` | only the browser sends it; page JavaScript cannot read it |
| CSRF token | a JavaScript variable (`csrfToken` in `api/client.ts`) | our code only; never `localStorage` |

After a page reload the variable is gone, but the cookie remains. So at start-up the app asks `GET /auth/me`: if the cookie is valid, the answer includes a fresh CSRF token. That call is the **session bootstrap** (`features/auth/session.ts`, `useSession`).

Python/Java analogy: the cookie is the `JSESSIONID`; the CSRF token is the extra hidden field Django puts in forms (`{% csrf_token %}`).

## 2. The session as cached server state

Lesson 03 split state into UI state and server state. "Who is logged in" is **server state**, so it lives in TanStack Query under the key `["session","me"]`:

- `data === undefined`: still asking (we show a loading screen, never a flash of the login page)
- `data === null`: the server said "not logged in" (401 turned into `null` by `fetchSession`)
- `data = {user, preferences, csrfToken}`: logged in

Every component reads the same cache, so logging in or out updates the header, guards and pages together.

## 3. Route guards are UX, not security

`RequireAuth` redirects visitors without a session to `/login`; `GuestOnly` sends logged-in users away from `/login`. They stop people from seeing empty pages. They do **not** protect anything: anyone can open DevTools and change JavaScript. The real protection is the server answering 401/403 (Lesson 04). Rule: *the frontend may hide, only the backend may forbid.*

`state={{ from: location.pathname }}` remembers where the visitor wanted to go; `safeRedirectTarget` only follows paths that start with a single `/`, otherwise an attacker could craft a login link that bounces you to `https://evil.example` (an **open redirect**).

## 4. What happens on a 401 anywhere

`apiRequest` calls a registered handler on any 401 (except the login, register and `/auth/me` calls, where 401 is an expected answer). The handler clears the session and all other cached data, so the guard sends the user to the login page. Why clear *all* cache? So a second person at the same computer cannot see the first person's library in the cache.

## 5. Forms with React Hook Form + Zod

A form needs: values, validation, error messages, a submit handler, a "submitting" flag. **React Hook Form (RHF)** manages these without re-rendering on every keystroke. `register("email")` returns the props (`name`, `onChange`, `ref`...) that connect an `<input>` to the form.

**`zodResolver`** lets a Zod schema do the validation. Our schemas (`emailSchema`, `passwordSchema`, `usernameSchema`) come from `packages/contracts`, so the browser and the server apply **the same rule**. Why still check on the server? Because browser checks can be skipped (curl never runs our JavaScript). The browser check is for speed and politeness; the server is the authority.

Error flow in `formErrors.ts → applyApiError`:
1. the server answers 409 with `details: [{path: "username", ...}]` → shown under the Username field;
2. anything else (wrong password, rate limit, network down) → one alert above the form (`errors.root.server`).

Accessibility: `TextField` links the label with `htmlFor`, marks `aria-invalid`, and connects the message with `aria-describedby`; error text has `role="alert"` so screen readers read it.

## 6. Small design decisions worth understanding

- **Verify-email needs a click.** A page that spent the one-time token on load would be burned by mail scanners (which pre-open links) and by React StrictMode (effects run twice in development). A button makes it one deliberate action.
- **Forgot password always says the same thing**, so the screen cannot be used to learn which emails have accounts (enumeration, Lesson 04).
- **Delete account is two steps** (button, then password) because it cannot be undone.
- **No fake settings.** There are no preference toggles yet, because none would do anything (decision S5).

## 7. Testing with a fake server

`test/fixtures.ts` has `sessionServer("in" | "out")`: a fake `/auth/me`. `renderApp(path)` renders the **real** routes, guards and shell at that path. Tests then type and click like a user and assert on what appears. Read `features/auth/authPages.test.tsx`: each `it(...)` is one sentence describing a behaviour. Note the "validates in the browser first" test: no handler is registered, so if the form called the API, MSW would fail the test. That is how you test "this must NOT be sent".

## 8. What to read, in order

`api/client.ts` → `api/auth.ts` → `features/auth/session.ts` → `RequireAuth.tsx` / `GuestOnly.tsx` → `LoginPage.tsx` → `formErrors.ts` → `components/ui/TextField.tsx` → `components/layout/AppShell.tsx` → `test/fixtures.ts` → `features/auth/authPages.test.tsx`.

## 9. Try it yourself

After the tests pass and both servers run (`npm run dev:api`, `npm run dev:web`):

1. Register at http://localhost:5173/register. Open Mailpit (http://localhost:8025), read the verification email, click the link, press the button. Watch the yellow banner disappear.
2. DevTools → Application → Cookies: find `mythoshelf_sid`. Note the `HttpOnly` tick. In the Console, type `document.cookie`: is it listed? (It should not be.)
3. DevTools → Network: log out, and inspect the `logout` request headers. Find `X-CSRF-Token` and `Origin`.
4. In Prisma Studio (`npm run db:studio -w @mythoshelf/api`) delete your `UserSession` row, then click "Profile" → "Save changes". What happens, and why? (Lesson part 4.)
5. Visit `/profile` while logged out. Which URL do you land on, and where do you return after logging in?
6. Break a rule: in `packages/contracts/src/auth.ts` change `PASSWORD_MIN_LENGTH` to 12, run `npm test`, and see which tests notice (web and API). Undo.

## 10. Check your understanding

1. Why is the CSRF token kept in a variable and not in `localStorage`, and how does the app get it back after a reload?
2. A friend says "I hid the Settings link from logged-out users, so it's secure". What is right and what is missing?
3. Why do we use the same Zod schemas in the browser and on the server, and why must the server check anyway?
4. Why does `fetchSession` turn a 401 into `null` instead of an error?
5. Why does the verify-email page wait for a button click?

(Answer in your own words; I'll tell you what is right, what is missing, and what a senior would add.)

## Glossary

**Session bootstrap**: asking the server "who am I?" at start-up · **Route guard**: component that redirects based on session · **Open redirect**: login link that sends you to a foreign site · **Controlled/uncontrolled input**: React-managed vs browser-managed value (RHF uses uncontrolled) · **Resolver**: adapter between RHF and a validation library · **Live region**: page area screen readers announce when it changes (`role="status"`, `role="alert"`)
