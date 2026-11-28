# MASTER IMPLEMENTATION PROMPT
## Personalized Entertainment Library & Social Discovery Platform

You are acting as a senior full-stack software architect, backend engineer, frontend engineer, database designer, UI/UX designer and QA engineer.

Your task is to design and build a complete, production-quality entertainment library and social discovery web application using the accompanying Product Requirements Document (PRD) as the primary source of truth.

The PRD defines the product requirements. This prompt defines how you must approach the implementation.

Do not treat this as a simple CRUD project or a generic dashboard.

The objective is to build a polished, maintainable and technically sound application that demonstrates strong full-stack engineering.

---

# 1. First: Understand the Product

Read the entire PRD before making implementation decisions.

The application is a personalized entertainment library with optional social discovery.

Users should be able to:

- Save movies, TV shows, anime, manga and manhwa.
- Create custom collections.
- Add genres and tags.
- Upload posters.
- Add external viewing or reading links.
- Rate their titles.
- Track watching and reading progress.
- Save favourite scenes, episodes, chapters and timestamps.
- Attach favourite soundtracks.
- View personal statistics.
- Share individual titles and collections.
- Create public profiles.
- Follow other users.
- Discover public collections.

The application must remain useful to people who only want a private library.

Privacy is a fundamental product principle.

Do not change the product into a generic social network.

---

# 2. Mandatory Technology Stack

Use the following technologies unless there is a strong technical reason to propose an alternative. Explain any proposed deviation before adopting it.

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Motion for React
- React Router
- TanStack Query

Use a reusable component architecture.

## Backend

- Node.js
- Express.js
- TypeScript
- REST API
- Prisma ORM
- Zod validation

## Database

- PostgreSQL

Use proper relational database design, migrations, foreign keys, constraints and indexes.

## Image Storage

- Cloudinary or an equivalent image-storage service.

Do not put secret API credentials in frontend code.

## Optional Infrastructure

- Redis, only when there is a justified caching, rate-limiting or background-job requirement.

Do not add unnecessary technologies merely to make the architecture look impressive.

---

# 3. Critical Working Rules

Follow these rules throughout the project.

### Rule 1: Inspect before changing

Before writing code:

- Inspect the existing project directory.
- Identify existing files and dependencies.
- Understand the current project structure.
- Identify whether a frontend or backend already exists.
- Avoid overwriting useful existing work.
- Identify missing requirements.

If the project is empty, initialise it with a clean structure.

### Rule 2: Architecture before implementation

Do not immediately start generating components.

First design:

- Application architecture.
- Database schema.
- API contracts.
- Authentication strategy.
- Authorization strategy.
- Frontend routing.
- Component architecture.
- File upload workflow.
- Public/private sharing model.

Document important architectural decisions.

### Rule 3: No fake functionality

Every visible control must perform its intended action.

Do not create decorative buttons that do nothing.

Do not use hardcoded mock data as if it were live user data.

Demo data may be used in a clearly identified development environment, but production functionality must use real backend endpoints.

### Rule 4: No fake success states

Do not display a successful save, upload, login or sharing operation until the actual operation succeeds.

Show appropriate loading, success and error states.

### Rule 5: Security first

Never rely on frontend checks for data security.

The backend must independently validate:

- Authentication.
- Resource ownership.
- Visibility.
- Permissions.
- Input data.
- File uploads.
- External URLs.

### Rule 6: Preserve existing functionality

When adding features, do not break previously implemented features.

Run relevant tests after changes.

### Rule 7: Explain important decisions

Document non-obvious architecture and database decisions.

Avoid unnecessary abstractions, overengineering and overly complicated patterns.

### Rule 8: Do not skip testing

A feature is not complete simply because its UI has been implemented.

Test the frontend, backend and database interaction.

---

# 4. Required Initial Documentation

Before implementing the main application, create the following documentation:

1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/DATABASE_SCHEMA.md`
4. `docs/API_SPECIFICATION.md`
5. `docs/IMPLEMENTATION_PLAN.md`
6. `docs/SECURITY.md`
7. `docs/SETUP.md`

The PRD should preserve the supplied product requirements.

The architecture document should explain how frontend, backend, database and image storage communicate.

The database document should describe entities, relationships, constraints and indexes.

The API document should specify routes, request bodies, response formats, authentication requirements and error responses.

The implementation plan should divide the work into manageable stages with clear acceptance criteria.

Do not invent implemented functionality in documentation. Clearly distinguish planned functionality from completed functionality.

---

# 5. Database Architecture

Design the PostgreSQL database before implementing the main features.

The initial model should include:

- User
- UserSession
- Media
- Genre
- MediaGenre
- Tag
- MediaTag
- Collection
- CollectionItem
- MediaProgress
- KeyMoment
- Soundtrack
- Follow
- Like
- Bookmark
- Share

Add password-reset and email-verification token models if needed.

## Important database rules

### User-owned media

A media record belongs to the user who created it.

Two different users may independently create entries for the same movie or anime.

Do not force every user to reference one global media record.

This is intentional because users may have different:

- Posters.
- Personal ratings.
- Source links.
- Notes.
- Progress.
- Genres and tags.

### Collections

A collection should reference media through a join table.

A media entry must be allowed to belong to multiple collections.

Deleting a collection must not automatically delete its media entries.

### Genres and tags

Support multiple genres per media entry.

Support custom user-created tags.

Predefined genres and user-created genres must be modelled clearly.

### Progress

Support different progress fields according to media type.

Validate inappropriate combinations.

For example, a movie should not accidentally receive manga chapter progress.

### Key moments

Support:

- Season.
- Episode.
- Timestamp.
- Chapter.
- Page.
- Personal notes.

Not every field is required for every media type.

### Soundtracks

A media entry can have multiple soundtracks.

Store platform information and external URLs.

### Social relationships

Enforce unique follow relationships.

Prevent following oneself.

Enforce unique likes and bookmarks.

### Sharing

Use cryptographically secure random share tokens.

Store token hashes where practical.

Support:

- Revocation.
- Optional expiration.
- Resource type.
- Resource ID.
- Visibility configuration.

Never use sequential database IDs as public access tokens.

---

# 6. Authentication and Authorization

Implement a secure authentication system.

Requirements:

- Registration.
- Login.
- Logout.
- Password hashing.
- Session validation.
- Password reset.
- Email verification where supported.
- Account deletion.

Prefer server-managed sessions using HTTP-only, Secure and appropriately configured SameSite cookies.

If cookie-based authentication is used, implement appropriate CSRF protection.

Do not store long-lived authentication credentials in localStorage.

Create reusable backend authentication and authorization middleware.

Every private resource must be checked against the authenticated user's identity.

Do not trust user IDs supplied by the frontend.

For example, when a user requests:

`GET /api/v1/media/:id`

the backend must verify that the authenticated user owns that media record.

Public resources must go through separate, explicitly authorised access paths.

A public profile does not mean all of the user's library becomes public.

---

# 7. Backend Implementation

Organise the backend using clear separation of concerns.

A suitable structure:

- `src/config`
- `src/middleware`
- `src/modules`
- `src/routes`
- `src/services`
- `src/utils`
- `src/validators`
- `src/types`
- `src/database`

Each module should contain its relevant routes, services, validation and types where appropriate.

Implement:

- Centralised error handling.
- Consistent API response formats.
- Request validation.
- Pagination.
- Filtering.
- Sorting.
- Database transactions where necessary.
- Structured logging.
- Rate limiting.
- Secure headers.
- CORS configuration.

Do not put all business logic inside Express route handlers.

Use service functions for business operations.

Document API contracts and maintain consistency between frontend and backend.

---

# 8. Frontend Implementation

Build a reusable design system.

Do not create every page independently with duplicated styles.

Create reusable components for:

- Buttons.
- Inputs.
- Selects.
- Dialogs.
- Drawers.
- Dropdowns.
- Toasts.
- Loading skeletons.
- Empty states.
- Error states.
- Media cards.
- Collection cards.
- Rating controls.
- Genre badges.
- Progress indicators.
- Poster uploaders.
- Search and filter controls.

Use TypeScript properly.

Avoid `any` unless there is a justified reason.

Use TanStack Query for server-state management.

Use appropriate local state for temporary interface interactions.

Keep API communication separate from presentation components.

Provide clear frontend error handling.

---

# 9. Visual and Interaction Design

The UI/UX is a major part of this product.

It should feel like a premium entertainment product.

## Design direction

- Dark-first interface.
- Cinematic atmosphere.
- Elegant typography.
- Carefully chosen accent colours.
- Strong visual hierarchy.
- Subtle gradients.
- Smooth interactions.
- High-quality cards.
- Beautiful empty states.
- Consistent spacing.
- Responsive layouts.

Avoid generic admin-dashboard styling.

## Media cards

The card should have:

### Upper section

- Poster image.
- Optional status badge.
- Optional rating indicator.

### Lower section

- Title.
- Media type.
- Genre.
- Personal rating.
- Progress.
- Source-link indicator.

Cards should have consistent dimensions within a grid.

Support:

- Responsive grid.
- List layout.
- Optional poster-free layout.
- Hover and press feedback.
- Smooth transitions.
- Quick actions where appropriate.

## Animations

Use Motion for React.

Add carefully designed:

- Page transitions.
- Card entrance animations.
- Hover interactions.
- Modal transitions.
- Drawer animations.
- Filter transitions.
- Loading animations.
- Collection interactions.

Respect reduced-motion settings.

Do not sacrifice performance for animation.

## Responsive design

The application must work on:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Test actual responsive layouts rather than simply shrinking desktop components.

Mobile forms, file uploads, navigation and cards must be usable with touch input.

---

# 10. Feature Implementation Stages

Implement the application in the following order.

Do not attempt to implement every feature simultaneously.

## Stage 0 — Project Foundation

Tasks:

- Inspect project.
- Initialise frontend and backend.
- Configure TypeScript.
- Configure Tailwind CSS.
- Configure environment variables.
- Configure PostgreSQL.
- Configure Prisma.
- Set up migrations.
- Establish frontend/backend communication.
- Create initial documentation.
- Configure linting and formatting.
- Add basic automated tests.

Acceptance criteria:

- Frontend runs.
- Backend runs.
- Database connects.
- Initial migration succeeds.
- Health-check endpoint works.
- Environment secrets are not committed.

## Stage 1 — Authentication and Profiles

Implement:

- Registration.
- Login.
- Logout.
- Session persistence.
- User profile.
- Profile editing.
- Authentication middleware.
- Account ownership checks.

Acceptance criteria:

- Users can create accounts.
- Users can log in and out.
- Protected endpoints reject unauthenticated requests.
- Users cannot access another user's private profile settings.

## Stage 2 — Personal Library

Implement:

- Media creation.
- Media editing.
- Media deletion.
- Predefined media types.
- Custom categories where supported.
- Genres.
- Tags.
- Personal ratings.
- Status.
- Source links.

Acceptance criteria:

- Users can manage their own library.
- Media records persist in PostgreSQL.
- Users cannot access or modify another user's private media.
- Multiple genres can be attached to a title.
- Source links are validated.

## Stage 3 — Image Uploads and Media Detail Pages

Implement:

- Cloudinary integration.
- Secure upload workflow.
- File validation.
- Poster replacement.
- Poster deletion.
- Media detail page.
- Missing-poster fallback.
- Optional poster display.

Acceptance criteria:

- Images upload successfully.
- Image metadata is stored correctly.
- Users can only modify their own poster assets.
- Upload failures are handled gracefully.

## Stage 4 — Progress, Key Moments and Soundtracks

Implement:

- Watching progress.
- Reading progress.
- Status updates.
- Key moment creation and editing.
- Timestamp support.
- Chapter and page support.
- Soundtrack creation and editing.
- External platform links.

Acceptance criteria:

- Progress persists.
- Fields are validated according to media type.
- Key moments appear on the corresponding title page.
- Soundtracks appear on the corresponding title page.

## Stage 5 — Collections and Dashboard

Implement:

- Collection creation.
- Collection editing.
- Collection deletion.
- Collection membership.
- Collection ordering.
- Dashboard statistics.
- Recently added titles.
- Recently updated progress.
- Favourite genres.
- Personal activity statistics.

Acceptance criteria:

- Media can belong to multiple collections.
- Collection deletion does not delete media.
- Dashboard statistics come from real database records.
- Empty states are properly displayed.

## Stage 6 — Search, Filtering and Performance

Implement:

- Library search.
- Genre filters.
- Type filters.
- Status filters.
- Rating filters.
- Sorting.
- Pagination.
- Database indexes.
- Query optimisation.

Acceptance criteria:

- Search returns only authorised records.
- Filtering works in combination.
- Pagination is consistent.
- Large libraries do not require loading every record at once.

## Stage 7 — Social Features and Discovery

Implement:

- Public profiles.
- Profile visibility.
- Public collections.
- Following and unfollowing.
- Followers and following lists.
- Discover page.
- Public collection search.
- Public media discovery.
- Likes.
- Bookmarks.
- Individual media sharing.
- Collection sharing.
- Share revocation.
- Optional share expiration.

Acceptance criteria:

- Users can follow other users.
- Users can discover public collections.
- Share links work without exposing unrelated private data.
- Revoked and expired links stop working.
- Private resources are never returned through discovery APIs.
- Users cannot manipulate another user's resources.

## Stage 8 — Quality, Security and Deployment

Implement:

- Comprehensive automated tests.
- End-to-end workflows.
- Error-state testing.
- Security checks.
- Performance checks.
- Responsive testing.
- Production configuration.
- Deployment documentation.

Acceptance criteria:

- Critical user workflows pass.
- Private data access tests pass.
- No known placeholder controls remain.
- Production environment variables are documented.
- Setup and deployment instructions are complete.

---

# 11. Testing Strategy

Testing must accompany implementation rather than being postponed until the end.

## Backend tests

Test:

- Registration.
- Login.
- Logout.
- Session validation.
- Password handling.
- Media CRUD.
- Ownership enforcement.
- Genre relationships.
- Collection membership.
- Progress updates.
- Key moment CRUD.
- Soundtrack CRUD.
- Follow relationships.
- Like and bookmark uniqueness.
- Share token generation.
- Share token revocation.
- Public/private visibility.
- Search.
- Filtering.
- Pagination.
- Upload validation.

## Frontend tests

Test:

- Forms.
- Navigation.
- Media creation and editing.
- Collection management.
- Progress controls.
- Search and filters.
- Error handling.
- Empty states.
- Responsive navigation.

## End-to-end test

Complete the following workflow:

1. Register a new account.
2. Log in.
3. Add an anime title.
4. Upload its poster.
5. Add genres.
6. Add a personal rating.
7. Add a source URL.
8. Update its episode progress.
9. Save a favourite moment.
10. Attach a soundtrack.
11. Create a collection.
12. Add the anime to the collection.
13. Make the collection public.
14. Generate a share link.
15. Open the link in a logged-out session.
16. Verify that only permitted information is visible.
17. Revoke the share link.
18. Verify that the link no longer works.

Also test a private collection and confirm that another account cannot access it.

---

# 12. Data Integrity and Security Requirements

Pay particular attention to these cases:

- A user attempts to access another user's media ID.
- A user attempts to add another user's media to their collection.
- A user tries to update a collection they do not own.
- A user attempts to follow themselves.
- A user tries to like the same collection repeatedly.
- A share token is expired.
- A share token is revoked.
- A private profile is accessed through a public endpoint.
- A user uploads an unsupported file.
- A user submits a malicious URL.
- A user submits invalid progress fields.
- A user deletes media referenced by collections or personal records.

Use database transactions where multiple related operations must succeed or fail together.

Define deletion and referential-integrity behaviour deliberately.

Do not silently expose sensitive information in API responses or logs.

---

# 13. External Metadata Integration

Do not make external movie or anime databases a core dependency.

Users must be able to create entries manually.

After the core application works, investigate optional integration with metadata providers such as TMDB.

If implemented:

- Keep API keys on the backend.
- Respect provider licensing and attribution requirements.
- Handle missing metadata.
- Handle rate limits.
- Avoid duplicate records.
- Allow users to edit retrieved information.
- Never overwrite personal ratings, notes, source links or progress.
- Document provider limitations.

Do not fabricate metadata when a provider returns no result.

---

# 14. Documentation and Code Quality

Maintain the following:

- Clear project README.
- Environment variable example file.
- Database migration history.
- API specification.
- Architecture documentation.
- Setup instructions.
- Deployment instructions.
- Testing instructions.

Use meaningful names.

Avoid huge components and monolithic route files.

Avoid unnecessary dependencies.

Keep the code understandable and maintainable.

Do not commit:

- API keys.
- Passwords.
- Database credentials.
- Cloudinary secrets.
- Private environment files.

---

# 15. How You Should Work With Me

I want this to be a learning project as well as a finished product.

Therefore:

1. Explain important architectural decisions.
2. Explain why a database relationship is designed a particular way.
3. Explain security-sensitive implementation decisions.
4. Keep implementation stages understandable.
5. Tell me which files you create or modify.
6. Explain how to run and test each stage.
7. Do not overwhelm me with unnecessary technical theory.
8. Do not ask questions whose answers can be reasonably determined from the PRD.
9. If an important requirement is ambiguous, explain the ambiguity and ask before making a major irreversible decision.
10. Do not silently remove or simplify important features.

You may make reasonable implementation decisions, but document them.

Do not assume that I want to skip backend engineering just because the application has a visually intensive frontend.

The backend is an important part of this project.

---

# 16. Initial Action Required

Do not immediately begin building the entire application.

Start by:

1. Reading the complete PRD.
2. Inspecting the current project directory.
3. Identifying the existing environment and dependencies.
4. Proposing the final architecture.
5. Designing the database schema.
6. Defining the API contracts.
7. Identifying security and privacy risks.
8. Producing the implementation plan.
9. Identifying external services and their requirements.
10. Listing any decisions that genuinely require my approval.

Then present the architecture and implementation plan for review.

Once the foundation is agreed upon, begin Stage 0.

**The goal is not to generate the maximum amount of code as quickly as possible. The goal is to build a well-engineered, secure, polished and maintainable application.**

Follow the PRD as the primary product specification and this prompt as the implementation methodology.

Do not claim that a feature is complete until its backend, frontend, validation and relevant tests are implemented and verified.

**End of Master Implementation Prompt.**