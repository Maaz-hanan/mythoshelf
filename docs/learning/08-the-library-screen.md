# Lesson 08: The library screen (URL as state, queries and mutations)

*Status: written with zip 14, UNVERIFIED until you paste passing test output and have clicked through the app.*

## 1. What we built

The web side of Stage 2: a **Library** page (search, filters, sort, paging, grid/list), an **add/edit form**, a **detail page** with delete, and a "Library" item in the top navigation. It talks to the API from zips 11 to 13.

## 2. Idea 1: the address bar is the state

Where do "type = anime, page = 2" live? Two options:

- **React state** (`useState`): easy, but reload, the back button and sending a link all lose it.
- **The URL** (`/library?type=ANIME&page=2`): the browser already knows how to reload, go back, and share it.

We chose the URL. `LibraryPage` never stores filters itself: every render it calls `queryFromSearch(searchParams)`, and every change calls `setSearchParams(...)`. Python analogy: the URL is a dictionary that is the only copy; functions read it and write it, nobody keeps a second copy.

Two small rules make this safe:
- `queryFromSearch` **drops anything unrecognised** (`?type=NOPE`, `?page=-3`). Without that the API would answer 400 for a typo someone typed in the address bar.
- `searchFromQuery` writes only non-default values, so a clean library has the clean address `/library`.

A filter change resets to page 1 (page 7 of a different filter may not exist). Only the Previous/Next buttons keep the page.

## 3. Idea 2: TanStack Query for lists

`useMediaList(query)` uses the query object as the **cache key**: `["library","list",{...}]`. Different filters are different keys, so each combination is cached and fetched separately. `placeholderData: keepPreviousData` keeps showing the old page while the next one loads, so the grid doesn't flash empty.

After a change (create, edit, delete) we call `invalidateQueries({ queryKey: ["library"] })`. Every key starting with `"library"` (lists, details, genres, tags) is marked stale and refetched if on screen. That is why all library keys share one first element. SQL analogy: it is like `DELETE FROM cache WHERE key LIKE 'library%'`.

On logout `signOutLocally` already removes every cache entry except the session, so the next person on the same browser never sees your titles.

## 4. Idea 3: optimistic update for the grid/list toggle

When you press "List", the page changes **immediately** and the request is sent after. If the server fails, we put the old value back and show a message. This is an *optimistic update*: assume success, undo on failure. We only do it for something cheap and harmless; for create and delete we wait for the server, because showing a fake "deleted" would be a lie.

The choice is saved as the existing preference `defaultLibraryView`, so it survives reload and other devices. That is the setting we promised only to show when it does something (decision S5).

## 5. Idea 4: one form for add and edit

`MediaForm` is used by both pages. Differences: starting values (`emptyFormValues` or `valuesFromDetail`) and what happens on submit. Everything the user types is **text**, and `toPayload` converts: empty text becomes `null`, "8.5" becomes the number 8.5, the custom type name is sent only for "Other". Why it matters: rating `0` and "not rated" are different things (0 is a score, `null` is no score), and `Number("")` is `0`: a classic bug. The unit tests in `libraryModel.test.ts` pin this.

Validation uses the **same field rules as the server** (from `@mythoshelf/contracts`), but the browser check is only for convenience. The server still validates everything; a server error for a field is placed under that field (`applyApiError`).

Small traps handled:
- Pressing **Enter** inside the "new genre" or "tag" box must not submit the whole form (`preventDefault`).
- Tags are compared **ignoring case** ("Cozy" and "cozy" are one tag), like the server.
- The source link is only clickable on the detail page when `isSafeSourceUrl` says it is http/https, and it opens with `rel="noopener noreferrer"`. A `javascript:` link would run code when clicked (XSS), so it is shown as plain text.

## 6. Why pages and not a drawer (decision S21)

The PRD sketches a side drawer. Pages give each screen an address, so back/reload/links work and tests are simple. Trade-off: leaving the list. Since the form is one component, a drawer can be added later.

## 7. Accessibility, briefly

Every input has a visible label; the grid/list buttons use `aria-pressed`; errors use `role="alert"`; the result count uses `aria-live="polite"`; the search is a `role="search"` form. The tests find elements by these labels and roles, so **if a test can find it, so can a screen reader**.

## 8. What to read, in order

`features/library/filters.ts` → `queries.ts` → `LibraryPage.tsx` → `formModel.ts` → `MediaForm.tsx` → `GenrePicker.tsx` / `TagInput.tsx` → `MediaFormPage.tsx` → `MediaDetailPage.tsx` → the tests (`library.test.tsx` first; the test names read like a spec).

## 9. Try it yourself

1. In the running app, apply a filter and a sort, then copy the address, open it in a private window (log in first) and see the same view.
2. Open `/library?type=NOPE&page=-3` and check the network tab: what did the page ask the API for?
3. Add a title with rating `0` and another with the rating left empty. How does each look in the list?
4. Stop the API (Ctrl+C in its tab) and press "List". What happens, and why?
5. Break a rule on purpose: in `filters.ts` remove the `page` handling so `page` always returns `Number(params.get("page"))`; run `npm test -w @mythoshelf/web` and see which test notices. Undo it.

## 10. Check your understanding

1. Why keep filters in the URL rather than `useState`? Name two things that only work because of that.
2. Why does changing a filter reset the page to 1?
3. `Number("")` is `0`. Where did we defend against that, and what would go wrong for a user?
4. Why is the grid/list toggle optimistic but delete is not?
5. Why must the detail page check the link before making it clickable, if the server already validates it?

(Answer in your own words; I'll tell you what is right, what is missing, and what a senior would add.)

## Glossary

**Cache key**: the label a cached result is stored under · **Invalidate**: mark cached data as out of date so it is fetched again · **Optimistic update**: show the result before the server confirms, undo on failure · **Controlled / uncontrolled input**: React owns the value / the browser owns it until you read it · **XSS**: running an attacker's script in your page · **`aria-*`**: attributes that describe elements to screen readers
