# Lesson 02: Dependencies, supply chain and reading a security audit

*Context: `npm audit` reported 3 "high" vulnerabilities right after our first install. This is a great real-world lesson.*

## 1. Your code is mostly other people's code

You installed ~20 packages. npm actually put **hundreds** on disk (`audited 413 packages`). Why? Every package has its own dependencies. The tree looks like:

```
prisma (we chose this)
 └─ @prisma/config   (Prisma's choice)
     └─ effect       (their choice, which we never asked for)
```

- **Direct dependency:** one *you* list in `package.json`.
- **Transitive dependency:** one pulled in by something else.

Command to see why something is installed: `npm why effect`.

This is the **software supply chain**: you inherit the quality and the security bugs of everything underneath you. Real products spend serious effort managing it.

## 2. Versions, `^`, and the lockfile

`"express": "^5.3.0"` means "5.3.0 or any newer **5.x**" (semantic versioning: MAJOR.MINOR.PATCH; a major bump = breaking changes allowed). The `^` allows safe-ish upgrades. `package-lock.json` records the **exact** version installed, so you, a teammate and the production server all get identical code. Hence: commit the lockfile.

## 3. Reading the audit report

```
effect  <=3.22.0   Severity: high
Effect: ReDoS in Schema.TemplateLiteral compiled regex
```

- **ReDoS** = Regular-expression Denial of Service. A badly built regex can take *exponential/cubic* time on a crafted input, freezing a single-threaded server (remember: Node has one thread! One slow regex blocks every user). It's the same "algorithm complexity" idea from your DSA course, used as a weapon.
- **"High" is a severity score, not "your app is hacked".** Ask three questions:
  1. *Is the vulnerable code reachable?* Only if untrusted input is decoded by that specific Effect feature. In our project Effect is used inside Prisma's command-line tool; our API never gives user input to it.
  2. *Dev tool or shipped code?* Here, mostly tooling.
  3. *Is there a patched version?* Yes: `effect 3.22.1`.
- Good engineers still fix it, because (a) it's cheap, (b) a clean audit makes *new* problems visible, and (c) code paths change over time.

## 4. Why not `npm audit fix --force`?

npm proposed installing `prisma@6.12.0`: an **older major version**. That "fixes" the warning by deleting the feature set we chose Prisma 7 for. `--force` means "break things if needed". Rule: **read what a fix will change before you let a tool change it.**

## 5. The right fix: `overrides`

In the root `package.json`:

```json
"overrides": { "effect": "^3.22.1" }
```

This tells npm: "whoever asks for `effect`, give them 3.22.1 or newer (3.x)". Minimal change, reversible, documented in `docs/DEPENDENCIES.md` along with when to remove it (once Prisma itself updates).

## 6. A second catch: `@types/node` 26 vs Node 22

`@types/node` describes the Node API to TypeScript. We run **Node 22** but npm had installed types for **Node 26**, so TypeScript would happily let us call functions that don't exist on our runtime. Types should match the runtime. We pinned them to 22.

## Try it

1. `npm why effect` (before and after the fix) and `npm ls effect`.
2. `npm audit` before vs after.
3. Open root `package.json` and find `overrides`.
4. Read the advisory: https://github.com/advisories/GHSA-7589-6fvf-x4pw. Find the sentence that says what kind of application is affected.

## Check your understanding

1. What's the difference between a direct and a transitive dependency? Give one of each from our project.
2. Why can a single slow regex affect *all* users of a Node server?
3. A teammate runs `npm audit fix --force` and everything "turns green". What could have silently gone wrong?
