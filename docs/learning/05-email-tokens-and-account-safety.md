# Lesson 05: Email links, one-time tokens and safe account changes

*Builds on Lesson 04. Status: the code is written but **not yet verified**; read the tests next to this text.*

## 1. Why email links need tokens

"Reset my password" is a request from someone who **cannot log in**. The only proof we can ask for is "you can read the inbox of this address". So we email a link containing a secret. Whoever holds the link can act, which is why the secret must be:

- **unguessable** (256 random bits, `generateToken()`),
- **short-lived** (verification 24 h, reset 1 h),
- **single-use** (`usedAt` is set the moment it is spent),
- **stored hashed** (the database holds `sha256(token)`; the raw token exists only in the email).

Analogy: a hotel key card. It opens one door, expires at checkout, and the front desk keeps a record that cannot be turned back into a working card.

## 2. Race conditions and the atomic claim

Two requests arrive with the same link at the same instant. "Check unused, then mark used" in two steps lets both pass the check. Instead we write:

```ts
const claimed = await tx.passwordResetToken.updateMany({ where: { id, usedAt: null }, data: { usedAt: new Date() } });
if (claimed.count !== 1) throw invalidToken();
```

The database performs check-and-set as **one atomic statement**; only one request can see `count === 1`. SQL parallel: `UPDATE ... WHERE used_at IS NULL` and inspecting rows affected. Java parallel: `compareAndSet` on an `AtomicBoolean`.

## 3. Not leaking whether an account exists

`POST /auth/forgot-password` answers `202` with an identical body whether or not the email is registered; the email is sent *without waiting*, so response time does not give it away either. Trade-off: the real user gets no on-screen "no such account" hint. We accept that, because otherwise anyone can test lists of emails against our service. (Registration still says "email already in use": the spec accepts that, and the sign-up limiter slows scanning.)

## 4. Why reset logs everyone out

If someone stole your password, they have a session. Resetting the password but leaving their session alive would make the reset pointless. So reset revokes **every** session; password *change* from inside the app revokes every session **except the current one**, so you are not kicked out of your own action.

## 5. 400 vs 401 for "wrong current password"

401 means "you are not logged in". Our web app will treat any 401 as "session expired, go to login". A wrong current password is a *validation* problem on a logged-in user, so it is a 400 with the field `currentPassword`. Picking the right status code is part of the contract.

## 6. Re-checking the password needs its own limiter

Change-password and delete-account both ask for the current password. If a thief steals a session cookie, those endpoints would let them *guess* the password. `sensitiveActionLimiter` allows 10 failures per 15 minutes per user.

## 7. Mailpit: a fake inbox

In development emails go to Mailpit (already in docker-compose), which catches them. Open http://localhost:8025 to read what the app "sent". In tests, `testOutbox` replaces SMTP, so tests read the link from memory. Nothing real is ever emailed during development.

## 8. Try it yourself

1. `npm run dev:api`, then register through curl (see Lesson 04) with an email like `me@example.test`. Open http://localhost:8025 and find the verification email.
2. Copy the token from the link and call `POST /auth/verify-email` with `{"token": "..."}` and an `Origin` header. Then call it again. What changes?
3. Call `POST /auth/forgot-password` for a registered and an unregistered email. Compare the two responses and Mailpit.
4. In Prisma Studio open `PasswordResetToken`. Why can't you use the stored `tokenHash` in the link?
5. In `token.service.ts` swap the order of the weak-password check and the claim in `resetPassword` (do not commit it). Which test fails and why does that order matter?

## 9. Check your understanding

1. Name four properties a reset token needs, and the attack each one blocks.
2. Why is `updateMany({ where: { usedAt: null } })` safer than "read the row, check, then update"?
3. Why does `forgot-password` send the email without `await`?
4. After a password reset, what happens to the sessions, and why?
5. Why is a wrong *current* password a 400 and not a 401?

## Glossary

**Atomic operation**: one indivisible step, no one can interleave · **Race condition**: result depends on timing of concurrent requests · **Single-use token**: stops working after first use · **Account enumeration**: learning which accounts exist from different answers · **SMTP**: the protocol for sending email · **Mailpit**: a local fake mail server for development
