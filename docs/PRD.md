# Product Requirements Document (PRD)
## Personalized Entertainment Library & Social Discovery Platform

**Project Name:** To be decided  
**Product Type:** Full-stack web application  
**Document Version:** 1.0  
**Status:** Initial Product Specification

---

# 1. Product Overview

## 1.1 Vision

Build a personalized entertainment library where users can organise, track, rate, remember and share the movies, television shows, anime, manga and manhwa they enjoy.

Unlike conventional entertainment databases, the platform focuses on personal ownership of information and customisation. Users should be able to record where they watched or read something, save favourite moments, attach soundtracks, maintain progress and organise content into collections.

The platform will also include an optional social discovery experience. Users can share selected collections, follow other users and discover entertainment through publicly shared libraries.

## 1.2 Product Objectives

The application should:

1. Provide a centralised library for different entertainment formats.
2. Allow users to organise content using categories, genres, tags and custom collections.
3. Support personal ratings, notes and progress tracking.
4. Allow users to save external viewing and reading links.
5. Support custom poster uploads from desktop and mobile devices.
6. Preserve favourite scenes, chapters and soundtracks.
7. Provide secure accounts and cloud-synchronised data.
8. Support private and public collections.
9. Enable social discovery without forcing users to participate.
10. Deliver a polished, responsive and animated user experience.

## 1.3 Target Users

- People who watch movies and television shows regularly.
- Anime enthusiasts.
- Manga and manhwa readers.
- Users who maintain personal watchlists and reading lists.
- Users who want to preserve favourite scenes, quotes and soundtracks.
- People who enjoy discovering entertainment through other people's collections.

## 1.4 Core Product Principles

- Private by default.
- User-controlled organisation.
- Manual entry must always be supported.
- No external metadata provider should be required for core functionality.
- Social features must remain optional.
- Personal data must never become public without an explicit user action.
- The application must be responsive across desktop, tablet and mobile.

---

# 2. Application Structure

## 2.1 Main Navigation

The application should have the following primary sections:

1. Dashboard
2. My Library
3. Collections
4. Discover
5. Following
6. Statistics
7. Profile
8. Settings

The navigation should adapt to screen size.

Desktop should use a sidebar or compact top navigation. Mobile should use an appropriately designed bottom navigation or collapsible navigation system.

## 2.2 Dashboard

The dashboard is the user's personal starting point.

It should contain:

- Welcome message.
- Total saved titles.
- Movies watched.
- TV shows completed.
- Anime completed.
- Manga and manhwa reading statistics.
- Currently watching and reading.
- Recently added titles.
- Recently updated progress.
- Favourite genres.
- Recent activity.
- Quick-add action.
- Shortcuts to custom collections.

Dashboard widgets should be configurable where practical.

## 2.3 My Library

The library contains all titles saved by the user.

Supported media types:

- Movie
- TV Show
- Anime
- Manga
- Manhwa
- Other / Custom

Users should be able to switch between:

- Grid view
- List view

Library filtering should support:

- Media type.
- Genre.
- Status.
- Personal rating.
- Custom tags.
- Date added.
- Completion date.
- Collections.

Sorting should support:

- Recently added.
- Recently updated.
- Alphabetical order.
- Highest rating.
- Lowest rating.
- Recently completed.

Users should be able to search by title.

---

# 3. Media Management

## 3.1 Create Media Entry

Users must be able to manually create an entry.

Required fields:

- Title.
- Media type.

Optional fields:

- Description.
- Poster image.
- Genres.
- Custom tags.
- Personal rating.
- Viewing or reading status.
- External source URL.
- Release year.
- Personal notes.
- Date started.
- Date completed.

The application must not require users to provide every optional field.

## 3.2 Media Types

Each media type should support appropriate fields.

### Movie

- Title.
- Release year.
- Genre.
- Personal rating.
- Status.
- Source URL.
- Poster.
- Personal notes.

### TV Show

- Title.
- Release year.
- Genres.
- Personal rating.
- Status.
- Current season.
- Current episode.
- Total seasons, if known.
- Source URL.
- Poster.

### Anime

- Title.
- Release year.
- Genres.
- Personal rating.
- Status.
- Current season.
- Current episode.
- Total episodes, if known.
- Source URL.
- Poster.

### Manga

- Title.
- Genres.
- Personal rating.
- Status.
- Current chapter.
- Total chapters, if known.
- Source URL.
- Poster.

### Manhwa

- Title.
- Genres.
- Personal rating.
- Status.
- Current chapter.
- Total chapters, if known.
- Source URL.
- Poster.

### Custom Media

Users may create custom media types in the future. The initial implementation should support the predefined types while keeping the data model extensible.

## 3.3 Media Status

Suggested statuses:

- Planned.
- Currently Watching.
- Currently Reading.
- On Hold.
- Completed.
- Dropped.

Status labels should adapt to the media type where appropriate.

For example, the UI can display "Currently Watching" for anime and "Currently Reading" for manga.

## 3.4 Personal Ratings

Users should be able to rate titles on a 0–10 scale, including decimal values if desired.

Ratings are personal and must not be confused with global ratings.

A missing rating should remain empty rather than automatically becoming zero.

## 3.5 Source Links

Each media entry can have an external source URL.

Examples include:

- Streaming websites.
- Reading websites.
- Official media pages.
- Other user-selected websites.

Clicking the source link should open the destination in a new browser tab.

Requirements:

- Validate URL format.
- Allow HTTPS and other explicitly supported safe URL schemes.
- Reject executable or dangerous schemes.
- Display the source link clearly.
- Allow users to edit or remove it.
- Never silently redirect users to a different destination.

The platform stores user-provided links. It does not host or stream the underlying media.

---

# 4. Poster and Image Management

## 4.1 Image Upload

Users must be able to upload their own posters.

Supported interaction:

- Drag and drop on desktop.
- Browse files on desktop.
- Select from the device gallery on mobile.
- Replace an existing poster.
- Remove a poster.

## 4.2 Image Display

Posters should appear at the top of media cards.

The card design should support:

- Image-first layout.
- Fallback artwork when no poster exists.
- Optional poster display toggle.
- Consistent image dimensions.
- Appropriate cropping.
- Lazy loading.

Users should be able to disable poster display globally or choose a text-focused library layout.

## 4.3 Image Storage

Use Cloudinary or an equivalent image-storage service.

Requirements:

- Upload images through a secure backend-controlled workflow.
- Store image URLs and provider identifiers in PostgreSQL.
- Validate file type and file size.
- Restrict uploads to supported image formats.
- Delete replaced or removed uploaded assets when appropriate.
- Do not expose secret storage credentials in frontend code.

---

# 5. Collections and Organisation

## 5.1 Custom Collections

Users can create multiple collections.

Examples:

- Favourite Anime.
- Best Movies.
- Childhood Shows.
- Must Read Manga.
- Comfort Shows.
- Top 10 Soundtracks.

Collection fields:

- Name.
- Description.
- Cover image, optional.
- Visibility.
- Creation date.
- Updated date.

## 5.2 Collection Membership

A media entry can belong to multiple collections.

The same media entry must not need to be duplicated to appear in several collections.

Users can:

- Add media to a collection.
- Remove media from a collection.
- Reorder collection entries.
- Rename collections.
- Edit descriptions.
- Delete collections.

Deleting a collection must not automatically delete the media entries inside it.

## 5.3 Genres and Tags

Genres should support multiple selections per media entry.

Provide common genres, but allow users to create custom genres or tags.

Genre examples:

- Action.
- Adventure.
- Comedy.
- Drama.
- Fantasy.
- Horror.
- Mystery.
- Romance.
- Sci-Fi.
- Thriller.
- Slice of Life.
- Psychological.

Custom tags can be used for more personal organisation.

---

# 6. Individual Media Detail Page

Every media entry should have a dedicated detail page.

Suggested layout:

1. Poster or backdrop.
2. Title and media type.
3. Personal rating.
4. Genre and tags.
5. Status and progress.
6. Source link.
7. Personal description and notes.
8. Key moments.
9. Soundtracks.
10. Collections containing the title.
11. Date added and completion information.

The detail page should feel visually richer than a basic database record.

It should use smooth transitions, carefully designed sections and responsive layouts.

---

# 7. Progress Tracking

Users should be able to record their watching or reading progress.

Examples:

- Anime: Season 2, Episode 8.
- TV Show: Season 4, Episode 3.
- Manga: Chapter 125.
- Manhwa: Chapter 76.

For movies, progress may be represented by status and optional viewing completion.

Requirements:

- Update progress manually.
- Preserve the previous progress value.
- Update the media status when appropriate.
- Display progress on cards and detail pages.
- Support unknown total episode or chapter counts.
- Allow users to reset or correct progress.
- Keep progress private unless explicitly shared.

Progress should be associated with the relevant user's media entry.

---

# 8. Key Moments

## 8.1 Purpose

Users should be able to preserve scenes, chapters, quotes or other memorable moments from a title.

## 8.2 Key Moment Fields

- Moment title.
- Description or personal note.
- Season, optional.
- Episode, optional.
- Timestamp, optional.
- Chapter, optional.
- Page number, optional.
- Date created.

The fields displayed should depend on the media type.

Examples:

**Anime / TV Show**

- Season 3.
- Episode 20.
- Timestamp 18:42.
- Note: "One of the best reveals in the series."

**Manga / Manhwa**

- Chapter 125.
- Page 14.
- Note: "Favourite panel."

**Movie**

- Timestamp 01:24:35.
- Note: "Favourite scene."

Users must be able to create, edit and delete their moments.

Key moments should appear inside the corresponding media detail page.

---

# 9. Soundtrack Management

## 9.1 Purpose

Users can associate favourite songs or soundtracks with specific titles.

## 9.2 Soundtrack Fields

- Track name.
- Artist, optional.
- Platform.
- External URL.
- Personal note.
- Date added.

Supported platforms:

- YouTube.
- Spotify.
- Apple Music.
- Other external links.

## 9.3 Behaviour

- Multiple soundtracks can be associated with one media entry.
- Users can edit and delete soundtrack records.
- Soundtracks should appear on the relevant media detail page.
- External links should open in a new tab.
- Platform icons may be displayed.
- Do not attempt to download or host the music.
- Do not assume that a platform permits embedded playback.

---

# 10. Social Features and Discovery

Social features are optional. The platform must remain fully useful as a private library.

## 10.1 User Profiles

Profiles should support:

- Username.
- Display name.
- Profile picture.
- Biography.
- Public collections.
- Publicly shared media.
- Followers.
- Following.
- Public statistics, if enabled.

Users should be able to configure profile visibility.

## 10.2 Public and Private Content

Default visibility should be private.

Users can choose:

- Private.
- Public.

The visibility of a collection should be independent of the visibility of the user's entire profile.

Private media, collections, personal notes, source links and progress must never be exposed through public endpoints unless explicitly selected for sharing.

## 10.3 Following System

Users can:

- Follow another user.
- Unfollow a user.
- View their following list.
- View their followers.
- Browse content shared by followed users.

Do not introduce direct messaging in the initial release.

## 10.4 Discover Page

The Discover page should show publicly available content.

Possible sections:

- Popular public collections.
- Recently shared collections.
- Recently added public titles.
- Featured user collections.
- Popular genres.
- Suggested profiles.

Discovery ranking should initially be simple, transparent and based on available signals.

Do not expose private user activity.

## 10.5 Likes and Bookmarks

Users can:

- Like public collections.
- Bookmark public collections.
- Remove likes.
- Remove bookmarks.

Likes and bookmarks must be unique per user and target.

## 10.6 Sharing

Users can share:

- Individual media entries.
- Entire collections.

Sharing should use unique, unguessable tokens.

Requirements:

- Generate secure random share tokens.
- Store token hashes where practical.
- Allow share links to be revoked.
- Allow users to regenerate links.
- Support optional expiration.
- Allow users to choose which fields are visible.
- Never expose private information by default.

A share link must only reveal the selected content.

---

# 11. Search and Filtering

## 11.1 Library Search

Search should support:

- Title.
- Genre.
- Tags.

Search should be scoped to the authenticated user's own library.

## 11.2 Discover Search

Discover search should support:

- Public users.
- Public collections.
- Public media entries.

Never return private resources in public search results.

## 11.3 Filtering

Filters should support:

- Media type.
- Genre.
- Status.
- Rating.
- Date added.
- Completion status.
- Collection membership.

## 11.4 Pagination

Paginate large results instead of loading the entire library or discovery feed.

Support sorting and filtering consistently across pages.

---

# 12. Personal Statistics and Analytics

The dashboard should display useful statistics derived from the user's own data.

Examples:

- Total titles saved.
- Movies completed.
- TV shows completed.
- Anime completed.
- Manga and manhwa titles.
- Total chapters read, when progress data supports calculation.
- Currently watching.
- Currently reading.
- Average personal rating.
- Favourite genres.
- Monthly additions.
- Completion trends.

Statistics should not fabricate missing data.

Do not infer episode counts or chapter totals when the user has not supplied them.

---

# 13. Authentication and Account Management

## 13.1 Authentication

Support:

- Account registration.
- Login.
- Logout.
- Password hashing.
- Secure session management.
- Password reset.
- Email verification where supported.

Use a secure authentication strategy suitable for a browser-based application.

Prefer HTTP-only, Secure and appropriate SameSite cookies for session credentials. Do not store long-lived authentication tokens in localStorage.

## 13.2 Account Management

Users should be able to:

- Update their profile.
- Change their password.
- Update preferences.
- Configure profile visibility.
- Delete their account.

Account deletion must handle associated user data and uploaded assets according to the application's documented deletion policy.

---

# 14. Technical Architecture

## 14.1 Frontend

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- Motion for React.
- React Router.
- TanStack Query.
- A suitable form and validation library.

The frontend should use reusable components and a consistent design system.

## 14.2 Backend

- Node.js.
- Express.js.
- TypeScript.
- REST API.
- Zod for request validation.
- Prisma ORM.

The backend must contain business logic and enforce permissions. Do not rely on frontend checks for security.

## 14.3 Database

- PostgreSQL.
- Prisma schema and migrations.

Use relational modelling and foreign-key constraints.

## 14.4 Image Storage

- Cloudinary or an equivalent managed image-storage service.

Use backend-controlled signed upload workflows where appropriate.

## 14.5 Optional Infrastructure

Redis may be introduced later for:

- Caching frequently accessed discovery results.
- Rate-limit storage.
- Background jobs.
- Other performance improvements.

Redis must not be introduced without a clear use case.

---

# 15. Database Requirements

The initial relational model should include the following entities.

## 15.1 User

- id
- username
- email
- passwordHash
- displayName
- bio
- avatarUrl
- profileVisibility
- createdAt
- updatedAt

## 15.2 Media

Represents a title saved by a particular user.

- id
- userId
- title
- mediaType
- description
- releaseYear
- personalRating
- status
- sourceUrl
- posterUrl
- posterProviderAssetId
- personalNotes
- dateStarted
- dateCompleted
- createdAt
- updatedAt

A media record belongs to its owner. Different users may create their own entries for the same title.

## 15.3 Genre

- id
- name
- ownerId, nullable for shared predefined genres
- createdAt

## 15.4 MediaGenre

- mediaId
- genreId

## 15.5 Tag

- id
- userId
- name

## 15.6 MediaTag

- mediaId
- tagId

## 15.7 Collection

- id
- userId
- name
- description
- coverImageUrl
- visibility
- createdAt
- updatedAt

## 15.8 CollectionItem

- id
- collectionId
- mediaId
- position
- addedAt

## 15.9 MediaProgress

- id
- mediaId
- currentSeason
- currentEpisode
- currentChapter
- totalSeasons
- totalEpisodes
- totalChapters
- updatedAt

Use validation rules so fields inappropriate for a media type cannot be submitted.

## 15.10 KeyMoment

- id
- mediaId
- title
- description
- seasonNumber
- episodeNumber
- timestampSeconds
- chapterNumber
- pageNumber
- createdAt
- updatedAt

## 15.11 Soundtrack

- id
- mediaId
- title
- artist
- platform
- externalUrl
- personalNote
- createdAt
- updatedAt

## 15.12 Follow

- id
- followerId
- followingId
- createdAt

Prevent users from following themselves and enforce uniqueness.

## 15.13 Like

- id
- userId
- collectionId
- createdAt

## 15.14 Bookmark

- id
- userId
- collectionId
- createdAt

## 15.15 Share

- id
- ownerId
- resourceType
- resourceId
- tokenHash
- visibilityOptions
- expiresAt
- revokedAt
- createdAt

## 15.16 Additional Tables

Include appropriate entities for:

- User sessions.
- Password reset tokens.
- Email verification tokens.
- Notification preferences, if needed.
- Activity records, if required for the discovery feed.

Use appropriate cascade and restriction rules. Avoid accidental deletion of data referenced by other users.

---

# 16. API Requirements

Use versioned REST endpoints, for example `/api/v1`.

The following is the initial API scope. Exact request and response schemas should be documented during implementation.

## Authentication

- POST `/auth/register`
- POST `/auth/login`
- POST `/auth/logout`
- GET `/auth/me`
- POST `/auth/forgot-password`
- POST `/auth/reset-password`

## User Profiles

- GET `/users/:username`
- PATCH `/users/me`
- GET `/users/:username/followers`
- GET `/users/:username/following`
- POST `/users/:userId/follow`
- DELETE `/users/:userId/follow`

## Media

- GET `/media`
- POST `/media`
- GET `/media/:id`
- PATCH `/media/:id`
- DELETE `/media/:id`

## Progress

- GET `/media/:id/progress`
- PUT `/media/:id/progress`

## Key Moments

- GET `/media/:id/moments`
- POST `/media/:id/moments`
- PATCH `/moments/:momentId`
- DELETE `/moments/:momentId`

## Soundtracks

- GET `/media/:id/soundtracks`
- POST `/media/:id/soundtracks`
- PATCH `/soundtracks/:soundtrackId`
- DELETE `/soundtracks/:soundtrackId`

## Collections

- GET `/collections`
- POST `/collections`
- GET `/collections/:id`
- PATCH `/collections/:id`
- DELETE `/collections/:id`
- POST `/collections/:id/items`
- DELETE `/collections/:id/items/:mediaId`

## Sharing

- POST `/shares`
- GET `/shares/:token`
- DELETE `/shares/:id`

## Discovery

- GET `/discover`
- GET `/discover/users`
- GET `/discover/collections`
- GET `/discover/media`

## Interactions

- POST `/collections/:id/like`
- DELETE `/collections/:id/like`
- POST `/collections/:id/bookmark`
- DELETE `/collections/:id/bookmark`

## Analytics

- GET `/analytics/overview`
- GET `/analytics/genres`
- GET `/analytics/activity`

## Uploads

- POST `/uploads/signature` or an equivalent secure upload-initiation endpoint.
- DELETE `/uploads/:assetId`, where permitted.

All endpoints must have defined authentication, authorization, validation, pagination and error-handling behaviour.

---

# 17. Security and Privacy

Security must be treated as a core requirement.

Implement:

- Password hashing using a modern password-hashing algorithm.
- Secure session cookies.
- Authentication middleware.
- Resource ownership checks.
- Role and visibility checks where necessary.
- Input validation.
- Safe URL validation.
- Upload validation.
- Rate limiting.
- CORS configuration.
- Secure HTTP headers.
- Protection against common injection and cross-site scripting risks.
- CSRF protection where required by the chosen cookie authentication strategy.
- Environment-based secrets.
- Safe error responses.
- Account deletion.
- Share-link revocation.

Never trust a user ID supplied by the frontend to establish ownership.

Derive the authenticated user identity from the verified server-side session.

Public endpoints must return only explicitly public fields.

A private collection must never become visible because a frontend component accidentally requests it.

---

# 18. UI/UX Requirements

## 18.1 Visual Direction

The application should have a premium, modern entertainment-library aesthetic.

Desired qualities:

- Dark-first visual design.
- Cinematic presentation.
- Clean typography.
- Strong visual hierarchy.
- Carefully chosen accent colours.
- Subtle gradients.
- Smooth transitions.
- Thoughtful card layouts.
- High-quality empty states.
- Responsive layouts.

Avoid a generic admin-dashboard appearance.

## 18.2 Media Cards

Cards should contain:

**Top section**
- Poster image.
- Optional status badge.
- Optional rating indicator.

**Bottom section**
- Title.
- Media type.
- Genre.
- Personal rating.
- Progress indicator, where relevant.
- Source-link indicator, where available.

Card interactions:

- Hover effects on desktop.
- Touch-friendly behaviour on mobile.
- Smooth navigation to detail pages.
- Optional quick actions.
- Responsive grid sizing.

## 18.3 Animation

Use Motion for React for:

- Page transitions.
- Card entrance animations.
- Hover and press interactions.
- Modal transitions.
- Drawer animations.
- Filter transitions.
- Loading placeholders.
- Collection interactions.

Animations must not compromise usability or performance.

Respect reduced-motion preferences.

Avoid excessive animation on every element.

## 18.4 Responsive Design

Support:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

The library grid must adapt to available width.

Forms and upload interactions must work on touch devices.

Use mobile-friendly navigation and appropriately sized interactive elements.

## 18.5 Application States

Every major screen should handle:

- Loading.
- Empty data.
- Error.
- Offline or network failure.
- Unauthorized access.
- Permission denied.
- No search results.
- Missing poster.
- Expired share link.

Do not leave screens blank when data is unavailable.

---

# 19. Performance and Reliability

Requirements:

- Paginated APIs.
- Database indexes for common queries.
- Efficient relational queries.
- Avoid unnecessary repeated database calls.
- Lazy-load images.
- Optimise image sizes.
- Avoid rendering the entire library unnecessarily.
- Cache only where justified.
- Handle concurrent updates safely.
- Provide useful logs without exposing sensitive information.

---

# 20. Testing Requirements

## Backend Tests

Test:

- Registration and login.
- Password hashing.
- Session validation.
- Media CRUD operations.
- User ownership.
- Genre relationships.
- Collection membership.
- Progress updates.
- Key moment CRUD operations.
- Soundtrack CRUD operations.
- Follow and unfollow.
- Like and bookmark uniqueness.
- Private resource protection.
- Share-token validation and revocation.
- Search and filtering.
- Pagination.
- Upload validation.

## Frontend Tests

Test:

- Authentication forms.
- Media creation and editing.
- Filtering and sorting.
- Progress updates.
- Collection management.
- Key moments.
- Soundtrack management.
- Responsive navigation.
- Error and empty states.

## End-to-End Tests

Test complete workflows:

1. Register a new account.
2. Create a media entry.
3. Upload a poster.
4. Add genres and a rating.
5. Add a source link.
6. Update progress.
7. Save a key moment.
8. Add a soundtrack.
9. Create a collection.
10. Add the media to that collection.
11. Make the collection public.
12. Open its share link in a logged-out browser.
13. Verify that private data remains inaccessible.

---

# 21. MVP Acceptance Criteria

The initial product is considered functionally complete when:

1. Users can register and securely log in.
2. Users can create, update and delete their own media entries.
3. Users can create custom categories, genres and tags.
4. Users can upload and manage posters.
5. Users can attach external source links.
6. Users can create and manage collections.
7. Users can track watching and reading progress.
8. Users can create key moments.
9. Users can attach soundtracks.
10. Users can search, filter and sort their library.
11. Users can view personal statistics.
12. Users can create public profiles.
13. Users can follow and unfollow users.
14. Users can share public collections and individual entries.
15. Users can discover publicly available collections.
16. Private resources remain inaccessible to unauthorised users.
17. The interface works on desktop and mobile.
18. Critical workflows are covered by automated tests.

---

# 22. Future Enhancements

These features should not delay the core product:

- TMDB metadata integration.
- Automatic poster and description retrieval.
- External metadata matching and duplicate detection.
- Import and export of personal libraries.
- Advanced recommendation engine.
- Personalised discovery recommendations.
- Advanced activity feeds.
- Notifications.
- More detailed statistics.
- Custom themes.
- PWA support.
- Offline library viewing.
- Additional metadata providers.

---

# 23. Success Criteria

The project should demonstrate:

- A well-structured full-stack architecture.
- Secure account and data management.
- A thoughtfully designed relational database.
- Reusable frontend components.
- Responsive and accessible design.
- Working media and collection management.
- Secure public/private sharing.
- Meaningful social discovery.
- Proper API documentation.
- Automated tests.
- Maintainable and understandable code.

The final result should feel like a cohesive entertainment product rather than a collection of unrelated CRUD screens.

**End of Product Requirements Document.**