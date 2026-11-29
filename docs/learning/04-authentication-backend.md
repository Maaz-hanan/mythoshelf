# Lesson 04 (part 1): Authentication on the backend

*Builds on Lessons 01 and 03. Part 2 (the login screens in the browser) comes with the web zip.*
*Status: the code in this lesson is written but **not yet verified**; run the tests and read them alongside this text.*

## 1. Two questions every backend asks on every request

1. **Authentication:** *who are you?* (prove it)
2. **Authorization:** *what may you do?* (decide it)

Stage 1 builds the first. Our `req.auth` object is the answer to "who is this request?", and **nothing else in the app is allowed to claim an identity**. A request body saying `{"userId": 5}` is just text from a stranger. That one rule is what makes "you can only edit your own movies" enforceable later.

## 2. Why a session and not a JWT

HTTP has no memory: each request arrives alone. Logging in must hand the browser something to show on later requests.

| | **Server-side session (our choice)** | **JWT (signed token)** |
|---|---|---|
| What the browser holds | a random meaningless string | a signed bundle of claims (user id, expiry) |
| Where the truth lives | a row in `UserSession` in PostgreSQL | inside the token itself |
| Logout / "kick this device" | delete or revoke the row: instant | cannot be undone before expiry unless you also keep a deny-list (which is a session table again) |
| Cost per request | one indexed DB lookup | verify a signature |
| Python/Java analogy | Flask/Spring HTTP session | a signed cookie with everything inside |

For a single product with one database, the session is simpler and safer. JWTs shine when many separate services must trust a token without calling a central database.

## 3. The cookie, flag by flag

On login the server sends `Set-Cookie: mythoshelf_sid=<random>; HttpOnly; SameSite=Lax; Path=/; Expires=...` (plus `Secure` in production).

- **`HttpOnly`**: page JavaScript cannot read it. If an attacker ever injects a script (XSS), it still cannot steal the session token. This is why we never put tokens in `localStorage`, which any script can read.
- **`Secure`**: only sent over HTTPS (production). Local dev uses plain `http://localhost`, so it is off there.
- **`SameSite=Lax`**: the browser withholds the cookie on cross-site POSTs. It is the first defence against CSRF (next section).
- **Random, 256 bits**: `crypto.randomBytes(32)`. Not guessable even with a billion guesses per second.

## 4. Never store the token itself: store its hash

`UserSession.tokenHash` holds `sha256(token)`. The browser has the token; the database has only the fingerprint. If someone steals a database backup they cannot log in as anyone. (Compare passwords: you never store the password either.)

Why is a fast hash (sha256) fine here but not for passwords? A session token is 256 random bits, so guessing is hopeless however fast the hash is. A *password* is short and human, so attackers try billions of guesses; there we want a hash that is **deliberately slow and memory-hungry**.

## 5. Password hashing: argon2id

`argon2.hash(password, { type: argon2id, memoryCost, timeCost, parallelism })`:

- adds a random **salt** automatically (two users with the same password get different hashes; see `security.test.ts`),
- costs ~19 MiB of memory and 2 passes per attempt, so brute-forcing a leaked table is expensive,
- produces a string like `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>` that records its own settings, so settings can be raised later and old hashes still verify.

Look at `utils/password.ts`. In tests we lower the cost on purpose; production keeps the real values.

**Timing leak and the dummy hash.** If an unknown email returned instantly but a wrong password took 80 ms, an attacker could learn which emails have accounts just by timing. So when the email is unknown we still verify against a throwaway hash (`getDummyHash`). Same work, same error, same message.

## 6. CSRF: why the cookie alone is not enough

Browsers attach your cookie to *every* request to our site, even one triggered by a hidden form on `evil.example`. So a cookie proves "this browser is logged in", not "the user meant this click". We use two layers:

1. **Origin check** (`originCheck.ts`): on every state-changing request, the `Origin` header must be one of our allowed origins. A page on `evil.example` cannot forge it.
2. **CSRF token** (`csrfProtect` in `middleware/auth.ts`): each session has a second random value. The browser gets it in the JSON response (not in a cookie) and must echo it in `X-CSRF-Token`. A foreign page cannot read our JSON, so it cannot know the value.

Order of a protected request: Origin allowed? → cookie maps to a live session? → CSRF header matches? → validate body → run the handler.

## 7. Rate limiting and lockout

`loginLimiter` allows 10 *failed* logins per 15 minutes per **(IP address, email)** pair. Why the pair? If we limited by email alone, a stranger could lock *you* out by typing your email wrong ten times. With the pair, they only lock out their own IP for that email. Trade-off: an attacker with many IPs gets 10 tries per IP; that is what the slow password hash and the common-password check are for.

## 8. Validation at the door (Zod, again)

`registerSchema` is in `packages/contracts`, so the browser and the server run the *same* rules. `.strict()` rejects unknown keys, so a client cannot sneak in `profileVisibility: "PUBLIC"` or `emailVerifiedAt`. This defence has a name, **mass assignment**; it is a classic bug in Rails/Django/Spring apps that copy request fields blindly into a model.

## 9. What to read, in order

`packages/contracts/src/auth.ts` → `middleware/originCheck.ts` → `middleware/auth.ts` → `modules/auth/auth.routes.ts` → `auth.service.ts` → `session.service.ts` → `utils/password.ts` → then the tests: `tests/auth.test.ts` (each `it(...)` is a sentence describing a rule).

## 10. Try it yourself

After the tests pass and `npm run dev:api` is running:

```bash
# register (note the Origin header: curl is not a browser, so we must add it)
curl -i -c jar.txt -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -d '{"email":"me@example.test","username":"me_test","password":"a-long-passphrase-1"}' \
  http://localhost:4000/api/v1/auth/register
# who am I? (jar.txt holds the cookie)
curl -i -b jar.txt http://localhost:4000/api/v1/auth/me
# logout WITHOUT the CSRF token: expect 403
curl -i -b jar.txt -H 'Origin: http://localhost:5173' -X POST http://localhost:4000/api/v1/auth/logout
```

1. In the `register` response find the `Set-Cookie` line and name each flag.
2. Open Prisma Studio (`npm run db:studio -w @mythoshelf/api`), look at `UserSession`: compare `tokenHash` with the cookie value in `jar.txt`. They must differ.
3. Run the same `register` twice and read the 409 body.
4. In `User`, copy `passwordHash`. Which parts of it could you read out (algorithm, memory, passes, salt)?
5. Break a rule on purpose: in `originCheck.ts` temporarily skip the check, run `npm test -w @mythoshelf/api`, and see which tests notice. Undo it.

## 11. Check your understanding

1. Why is a random session id in an `HttpOnly` cookie safer than a token stored in `localStorage`?
2. We store `sha256(token)`, yet passwords get argon2id. What differs about the two secrets?
3. A page on `evil.example` makes your browser POST to our API. Which two checks stop it, and why can't the page defeat them?
4. Why does login answer "Incorrect email or password" for both an unknown email and a wrong password, and what extra work makes the *timing* match?
5. Why is the lockout keyed on (IP, email) rather than email alone?

(Answer in your own words; I'll tell you what is right, what is missing, and what a senior would add.)

## Glossary

**Authentication / authorization**: who you are / what you may do · **Session**: server-side record of a logged-in browser · **Cookie flags**: `HttpOnly`, `Secure`, `SameSite` · **Salt**: random per-password value mixed into the hash · **CSRF**: tricking a logged-in browser into sending a request · **Origin**: scheme+host+port of the page that sent a request · **Mass assignment**: accepting fields the client should not control · **Enumeration**: learning which accounts exist from differing responses
