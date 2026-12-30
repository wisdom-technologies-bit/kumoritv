# KumoriTV implementation checklist

This is the source-of-truth tracker for the 100-item build plan. Check an item only after its implementation is committed and the relevant behaviour/build has been verified. A pushed commit alone is not proof of completion.

**Status key:** [ ] Not verified · [x] Implemented and verified · [~] Partially implemented / needs verification

## 1. Core platform and navigation
- [~] 01. Finish the responsive global layout. (Responsive breakpoints and overflow/focus hardening pushed; awaiting production build and device verification.)
- [~] 02. Build a polished desktop navigation bar. (Shared navigation component, active route states and responsive search/account controls pushed; awaiting production build and visual verification.)
- [~] 03. Build a mobile navigation menu. (Accessible menu toggle and collapsible mobile link panel pushed; awaiting production build and device/keyboard verification.)
- [~] 04. Add a consistent footer. (Shared responsive footer mounted in the root layout with discovery/account links; awaiting production build and route verification.)
- [~] 05. Add loading skeletons across the site. (Root, browse and anime-detail route loading UIs added with responsive shimmer placeholders and reduced-motion support; awaiting production build and route verification.)
- [~] 06. Add friendly error pages. (Shared retry/home error UI and route-specific boundaries added for homepage, browse and anime detail; awaiting production build and forced-error verification.)
- [~] 07. Add a custom 404 page. (Branded responsive 404 page with home and catalogue recovery links added; awaiting build and unknown-route verification.)
- [~] 08. Add a global error boundary. (Root-level global-error.tsx added with standalone fallback UI, retry/home actions and error digest; awaiting build and forced-root-error verification.)
- [~] 09. Add toast notifications. (Global accessible toast provider with success/error/info variants, auto-dismiss and manual dismiss added; watchlist actions emit feedback. Awaiting build and interaction verification.)
- [~] 10. Add a consistent dark glassmorphism design system. (Central design tokens and reusable surface, button, field, chip and divider primitives added; awaiting build and visual regression review.)

## 2. Anime discovery and catalogue
- [~] 11. Trending anime page. (Dedicated /trending route with AniList trending query, responsive ranked poster grid, metadata, cache revalidation, timeout handling and catalogue fallback added; awaiting build and live catalogue verification.)
- [~] 12. Popular anime page. (Dedicated /popular route with AniList POPULARITY_DESC query, responsive ranked poster grid, metadata, ten-minute cache revalidation, timeout handling and catalogue fallback added; footer navigation links to Popular. Awaiting build and live catalogue verification.)
- [~] 13. Current-season anime page. (Dedicated /seasonal route calculates the current UTC season/year, fetches the seasonal AniList catalogue sorted by popularity, and renders a responsive ranked grid with timeout/error fallback; header and footer link to the route. Awaiting build and live-data verification.)
- [~] 14. Upcoming-season anime page. (Dedicated /upcoming route calculates the next calendar season/year, fetches announced AniList titles sorted by popularity, and reuses the responsive seasonal poster grid with timeout/error fallback; primary and footer navigation link to it. Awaiting production build and live-data verification.)
- [~] 15. All-time top anime page. (Dedicated /top route fetches AniList SCORE_DESC results, displays a responsive ranked poster grid with score badges and metadata, and includes timeout/error fallback; primary and footer navigation link to it. Awaiting production build and live-data verification.)
- [~] 16. Recently updated anime page. (Dedicated /updated route fetches AniList UPDATED_AT_DESC results, displays ranked posters with catalogue update dates and metadata, and includes timeout/error fallback; primary and footer navigation link to it. Awaiting production build and live-data verification.)
- [~] 17. Recently released anime page. (Dedicated /released route fetches AniList currently RELEASING titles sorted by START_DATE_DESC, displays premiere dates, airing labels, scores and posters, and includes timeout/error fallback; primary and footer navigation link to it. Awaiting production build and live-data verification.)
- [~] 18. Genre browsing. (Added /genres directory with 19 genre links and dynamic /genres/[genre] AniList results pages, ranked by popularity with responsive poster grids, metadata, caching, timeout handling and friendly fallbacks; header and footer navigation updated. Awaiting production build and live-data verification.)
- [~] 19. Format browsing: TV, movie, OVA and special. (Added /formats directory and dynamic /formats/[format] AniList pages for TV, Movie, OVA and Special, with popularity-ranked responsive poster grids, metadata, validation, caching and friendly fallbacks; header and footer navigation updated. Awaiting production build and live-data verification.)
- [~] 20. Advanced catalogue filters. (Browse now supports validated genre, format, season, year and minimum-score filters through AniList GraphQL variables, with a responsive glass-style GET filter panel and reset action. Awaiting production build and live filter verification.)
- [~] 21. Search suggestions. (Added a debounced AniList-powered suggestion API and accessible live dropdown in the shared header, with poster/title/format/year, loading/empty states and full-results navigation. Awaiting production build and keyboard/mobile verification.)
- [~] 22. Search history. (Added browser-local recent search history, saved on submitted searches and full-results actions, with eight-item limit, duplicate de-duplication, individual removal and clear-all controls. Awaiting production build and browser-storage/keyboard verification.)
- [~] 23. Search result pagination. (Browse now requests AniList pageInfo and renders Previous/Next controls with page counts; pagination links retain all active search and filter parameters. Awaiting production build and multi-page/filter verification.)
- [~] 24. Anime detail pages with complete AniList metadata. (Expanded the detail route with AniList titles/synonyms, synopsis, banner/poster, scores, popularity, favourites, release dates, season, format, status, source, origin, episode duration/count, studios, spoiler-filtered tags and external reference links. Added responsive metadata panels and request timeout/invalid-ID handling; awaiting build and live-data verification.)
- [~] 25. Related anime recommendations. (Anime detail pages now request AniList community recommendations, render up to 12 linked recommendation cards with posters, scores, format and year, and adapt the grid for desktop/tablet/mobile. Empty recommendation sets are omitted; awaiting build and live-data verification.)

## 3. Streaming and playback
- [~] 26. Finish Anivexa episode discovery integration. (Confirmed the Anivexa episode response contract and added server-side normalization for provider metadata, sub/dub episode arrays, filler/title/IDs and provider errors; validated provider filtering, AniList ID checks and a 12-second upstream timeout. Episode UI now shows per-provider audio-track coverage. Awaiting build and live API verification.)
- [~] 27. Finish ani-api stream resolution integration. (Hardened the MAL-ID lookup and ani-api stream request with strict ID/audio validation, 12-second upstream timeouts, private/no-store responses, safe upstream error mapping, server-only API-key forwarding and HTTPS playlist URL validation. Production build and live ani-api contract verification remain pending.)
- [~] 28. Sub and dub selection. (Added explicit Japanese/Sub and English/Dub controls with accessible pressed states, persisted the selected audio track in browser-local storage, and made track changes clear stale stream/error state. The chosen track is passed to the server stream resolver; production build and live playback verification remain pending.)
- [~] 29. Quality selection. (Added Auto/Best, 1080p, 720p, 480p and 360p choices in the playback panel; the selected quality is sent to the server resolver, validated against a strict allowlist and forwarded to ani-api. Changing quality clears the old stream so the next play resolves the requested rendition. Production build and live provider quality support remain to be verified.)
- [~] 30. HLS playback reliability. (Added bounded HLS.js network retry and media recovery, tuned manifest/level/fragment request timeouts and retry limits, added native playback error reporting, guarded asynchronous engine startup, and cleaned up listeners/player resources on source changes. Production build and real-stream fault testing remain pending.)
- [~] 31. Native playback fallback. (Expanded native HLS capability detection across common MIME types, prefers browser-native HLS when available, and handles HLS.js dynamic-import failure and unsupported-engine cases with clear fallback errors. Production build and device/browser playback verification remain pending.)
- [~] 32. Player loading and error states. (Added distinct stream-attachment and buffering feedback, native video event-driven ready/playing states, accessible status/error announcements and an in-player retry action. Production build and real-stream/browser verification remain pending.)
- [~] 33. Next-episode navigation. (Added a next-available-episode action that skips missing episode numbers, selects the next episode and resolves its stream directly; the action disables at the end of the available list. Production build and live playback verification remain pending.)
- [~] 34. Previous-episode navigation. (Added a previous-available-episode action that skips missing episode numbers, selects the earlier episode and resolves its stream directly; the action disables at the beginning of the available list. Production build and live playback verification remain pending.)
- [~] 35. Auto-play next episode. (Added an ended-event handler that advances to the next available episode, skips numbering gaps, and resolves its stream automatically. Added an accessible opt-out toggle with a browser-local preference that defaults to enabled. Production build, autoplay-policy and real-stream verification remain pending.)
- [~] 36. Skip-intro support. (Added an in-player Skip intro action during playback, with a configurable 1:00–5:00 target that is remembered on the device. The control appears only while the video is before the configured point and long enough to seek there. Intro timing is user-configured rather than inferred from provider metadata. Production build and real-stream seeking verification remain pending.)
- [~] 37. Skip-outro support. (Added a configurable in-player Skip outro action shown when the remaining video duration reaches the selected 0:30–4:00 threshold. The action seeks close to the end so normal completion and auto-play-next can proceed. Production build and real-stream seeking verification remain pending.)
- [~] 38. Subtitle selection. (Added a player subtitle-language selector for subtitle tracks exposed by HLS.js or the browser's native TextTrack API, including an Off option and default-track selection. Production build and stream-specific subtitle verification remain pending.)
- [~] 39. Subtitle display and styling controls. (Added Small/Medium/Large caption sizing and Dark/Transparent caption backgrounds using the video cue styling API. Preferences persist in browser storage and controls appear when subtitle tracks are available. Fixed the Item 43 resume effect ordering that blocked TypeScript compilation. Production build and browser/provider verification remain pending.)
- [~] 40. Fullscreen support. (Added a custom accessible fullscreen toggle using the Fullscreen API, synchronizes its state with Escape/browser controls, and expands the player video to the viewport with responsive overlay controls. Production build and browser/device verification remain pending.)
- [~] 41. Picture-in-picture support. (Added a capability-detected picture-in-picture button using the standard browser API, with enter/exit state synchronization and clear failure feedback. Unsupported browsers do not expose the control. Production build and browser/device verification remain pending.)
- [~] 42. Playback speed controls. (Added 0.5×, 0.75×, 1×, 1.25×, 1.5×, 1.75× and 2× selection, applies the rate to the active video and again after media metadata loads, and remembers the choice in browser storage. Production build and real-stream/browser verification remain pending.)
- [~] 43. Resume playback from saved progress. (Added browser-local continue-watching state, a Resume episode action and authenticated Neon sync for signed-in users through GET/POST/DELETE `/api/watch-progress`. Progress saves every five seconds, restores the latest episode/position, and clears on completion. Apply the updated `db/schema.sql`; production build and multi-device/live-stream verification remain pending.)
- [~] 44. Remember the selected audio preference. (Reconciled the existing Sub/Dub preference implementation: loads `kumoritv:preferred-audio` on mount, validates the stored value, and persists changes locally after preference initialization. Build and browser persistence/reload verification remain pending.)
- [~] 45. Handle expired or unavailable stream links. (The stream API now recognizes upstream 401/403/410 responses as expired or inaccessible links and returns a safe refresh instruction; native media and fatal HLS failures explain that links may have expired and offer a fresh stream-resolution action. Production build and live expired-link/provider verification remain pending.)

## 4. Accounts and authentication
- [~] 46. Finish registration and sign-in flows. (Added a dedicated `/register` page with validated passwordless email registration through the existing Auth.js Resend provider, secure verification-link messaging, and navigation between registration and sign-in. Existing OAuth/email sign-in actions remain on `/login`. Build, email delivery and first-time/existing-user verification remain pending.)
- [~] 47. Google sign-in. (Auth.js Google provider is configured, `/login` exposes a server-action Continue with Google flow, and successful authentication redirects to the homepage. Added Google Cloud OAuth client setup, production/local callback URLs, environment-variable names and deployment/test guidance to README. Google Cloud credentials, consent-screen status, live OAuth callback, new/existing account behaviour and production build still require verification.)
- [~] 48. Discord sign-in. (Auth.js Discord provider is configured and `/login` already exposes a server-action Continue with Discord flow with homepage redirect. Added Discord Developer Portal setup, production/local callback URLs, environment-variable names and deployment/test guidance to README. Provider credentials, live callback, account-linking behaviour and production build remain to be verified.)
- [~] 49. AniList OAuth sign-in. (Custom Auth.js AniList OAuth provider exchanges authorization codes, queries the Viewer profile and maps AniList ID/name/avatar to the user profile. Hardened the profile lookup with a 10-second timeout, access-token presence check and GraphQL/viewer validation; documented developer-console setup, callback URLs and environment variables. AniList client credentials, live OAuth callback, account persistence and production build still require verification.)
- [~] 50. Email sign-in. (Auth.js Resend magic-link sign-in is available on `/login` and shared with `/register`. Hardened both server actions with trimmed, lowercase email normalization and server-side format/length validation; login now displays an accessible invalid-email message. Documented Resend sender-domain verification, API-key setup and testing. Live delivery, verification-link completion, account persistence and production build remain pending.)
- [~] 51. Sign-out functionality. (The shared SiteHeader now reads the Auth.js server session and displays Sign out only for authenticated viewers. The sign-out server action calls Auth.js `signOut` and redirects to the homepage. Interactive mobile navigation was extracted into a dedicated client component so the header can remain server-rendered and session-aware. Build and authenticated/unauthenticated browser verification remain pending.)
- [~] 52. Account settings page. (Added an authenticated `/settings` page with account identity, saved Sub/Dub and video-quality defaults, Neon-backed preference updates using `user_preferences`, success/error feedback, and sign-out/back navigation. The shared header links signed-in viewers to Settings. Production build, applied-schema and authenticated save/reload verification remain pending.)
- [~] 53. User profile page. (Added a protected `/profile` route with Auth.js account identity/avatar, library summary counts from the signed-in user's Neon watchlist and watch-progress rows, links to watchlist/settings/browse, responsive dark-glass styling, and a clear fallback when database statistics are unavailable. Added a Profile link to the authenticated shared header. Build and authenticated database/browser verification remain pending.)
- [~] 54. Profile avatar management. (Added an authenticated `/api/profile/avatar` endpoint for upload/removal, validates JPEG/PNG/WebP/GIF signatures and enforces a 256 KB limit, stores the image on the signed-in user's Auth.js `users.image` record, and adds profile-page preview/change/remove controls with accessible feedback. Production build, real Neon persistence and browser upload testing remain pending.)
- [~] 55. Session management. (Added authenticated session listing and per-session revocation plus a revoke-all-other-sessions action in Account Settings. Session tokens are never returned to the browser, and the current session is protected from revocation. Persistent controls require Neon database-backed Auth.js sessions; JWT-only mode displays the limitation. Production build, live database and multi-device verification remain pending.)
- [~] 56. Protected routes and authorization checks. (Verified server-side Auth.js guards on `/profile` and `/settings`, and user-scoped authentication checks on watchlist, watch-progress, avatar and session APIs. Added a shared same-origin mutation guard to watchlist, watch-progress, avatar and session-revocation endpoints; cross-origin browser requests are rejected. Production build, authenticated/unauthenticated route tests and CSRF/security verification remain pending.)

## 5. Personal anime library
- [~] 57. Add anime to a watchlist. (Connected the anime detail Add to watchlist action to the authenticated Neon watchlist API, added a targeted membership lookup instead of downloading the full list, retained PLANNING as the default status, added success/error feedback and a sign-in link that returns to the anime detail page. Production build, applied-schema and live account persistence verification remain pending.)
- [~] 58. Remove anime from a watchlist. (Connected the anime detail watchlist control to the authenticated, user-scoped DELETE endpoint; the API now reports whether a row was actually removed, and the UI handles already-removed entries without showing a false success. Same-origin mutation protection is enforced. Production build and live Neon/browser verification remain pending.)
- [~] 59. Watching list. (Added an authenticated `/watchlist` page that loads the signed-in user's CURRENT entries from the Neon API, resolves AniList poster/title metadata, supports refresh and removal, and provides empty/error/loading states with responsive styling. Production build, applied-schema and live account/browser verification remain pending.)
- [~] 60. Completed list. (Added an authenticated `/watchlist/completed` page that loads the signed-in user's COMPLETED entries from the Neon watchlist API, resolves AniList posters and metadata, supports refresh/removal, and provides loading/error/empty states plus category navigation. Production build, applied-schema and live account/browser verification remain pending.)
- [~] 61. Planning-to-watch list. (Added an authenticated `/watchlist/planning` page that loads the signed-in user's PLANNING entries from the Neon watchlist API, resolves AniList posters and metadata, supports refresh/removal, and provides loading/error/empty states with category navigation. Production build, applied-schema and live account/browser verification remain pending.)
- [~] 62. On-hold list. (Added an authenticated `/watchlist/on-hold` page that loads the signed-in user's PAUSED entries from the Neon watchlist API, resolves AniList posters and metadata, supports refresh/removal, and provides loading/error/empty states with navigation across library categories. Production build, applied-schema and live account/browser verification remain pending.)
- [~] 63. Dropped list. (Added an authenticated `/watchlist/dropped` page that loads the signed-in user's DROPPED entries from the Neon watchlist API, resolves AniList posters and metadata, supports refresh/removal, and provides loading/error/empty states with navigation across library categories. Production build, applied-schema and live account/browser verification remain pending.)
- [~] 64. Favourite anime. (Added a user-scoped Neon favourites table and authenticated GET/POST/DELETE API with same-origin mutation checks, plus an anime-detail favourite toggle, an authenticated `/favorites` library page with catalogue metadata, refresh/removal and empty/error/loading states, and sign-in handling with toast/error feedback. Apply the updated `db/schema.sql`; production build and live account/database/browser verification remain pending.)
- [~] 65. Personal ratings. (Added an authenticated, user-scoped Neon ratings table and GET/POST/DELETE API with same-origin mutation protection and a database 1–10 constraint. Anime detail pages now provide an interactive personal 1–10 rating control with saved-state loading, update/clear actions, sign-in handling and toast/error feedback. Apply the updated `db/schema.sql`; production build and live account/database/browser verification remain pending.)
- [~] 66. Watchlist sorting and filtering. (Added a reusable responsive library control across Currently watching, Completed, Planning, On hold and Dropped. Users can search titles, filter by AniList format and minimum score, and sort by recently added, title A–Z or highest community score; includes result counts and clear-filter empty state. Production build and interactive browser verification remain pending.)
- [~] 67. Watch progress tracking. (Playback now persists resume position locally and to the authenticated, user-scoped Neon API, restores the newest saved position, throttles in-play saves, flushes progress on pause, and clears completed episodes. Dedicated watch route is in place; production build, database migration and cross-device verification remain pending.)
- [~] 68. Continue-watching section. (Added a personalized homepage rail for signed-in users, backed by the user's latest 12 Neon watch-progress records. AniList metadata is batch-loaded, cards link directly to /watch/[id], and empty, signed-out, database-unavailable and catalogue-unavailable states fail closed without disrupting the homepage. Build and authenticated live-data verification remain pending.)
- [~] 69. Recently watched history. (Added an authenticated `/history` page backed by a user-scoped watch-progress history endpoint, newest-first ordering, AniList title/poster metadata, title search, episode and last-played details, resume links to `/watch/[id]`, per-anime removal and clear-all controls. Production build, applied-schema and authenticated database/browser verification remain pending.)
- [~] 70. Synchronize supported library data with AniList. (Added an authenticated, same-origin protected POST endpoint that reads the signed-in user's stored AniList OAuth token from Auth.js accounts, then pushes up to 500 user-scoped KumoriTV watchlist entries and their supported statuses to AniList using SaveMediaListEntry. Added settings UI with progress, counts and partial-failure reporting. This is intentionally one-way KumoriTV-to-AniList; it does not import AniList-only entries or overwrite KumoriTV from AniList. Requires a valid, unexpired AniList OAuth connection. Production build, OAuth-token persistence and live AniList account verification remain pending.)

## 6. User experience and personalization
- [~] 71. Personalized homepage. (Homepage now adapts its hero for authenticated viewers with a first-name welcome, live user-scoped Neon watchlist count, and a direct library action; signed-out visitors retain the discovery hero. Continue-watching remains integrated below the hero. Production build, live Neon count and authenticated/anonymous browser verification remain pending.)
- [~] 72. Continue-watching homepage rail. (Enhanced the authenticated homepage rail with relative last-watched timestamps, a direct Recently watched history link, and tighter small-screen card sizing. Existing user-scoped progress lookup, AniList metadata mapping and /watch/[id] resume links remain in place. Production build, real progress timestamp rendering and responsive browser verification remain pending.)
- [~] 73. Recommended anime rail. (Added a signed-in homepage rail based on the user's six most recently watched titles, deduplicated AniList community recommendations, and responsive poster cards linking to anime details. Requires production build and authenticated live-data verification.)
- [~] 74. Recently viewed anime rail. (Added an authenticated homepage rail ordered by the user's latest saved playback activity, resolving AniList titles/posters and preserving the history order. Includes a link to full watch history; production build and authenticated live-data verification remain pending.)
- [~] 75. User-selected preferred genres. (Added 18 selectable AniList genres to account settings, server-side allowlist validation, persistence in user_preferences.preferred_genres, and responsive checkbox styling. Apply the updated db/schema.sql migration; build and save/load verification remain pending.)
- [~] 76. User-selected preferred audio language. (Connected the saved account-level sub/dub preference to the watch player through an authenticated, user-scoped preferences endpoint. The player loads the account preference before stream selection and keeps browser-local fallback for signed-out/offline use. Build and cross-device verification remain pending.)
- [~] 77. Theme preferences. (Added an account-level dark/light/system theme selector in settings, validated and persisted `preferred_theme` in Neon, exposed it through the authenticated no-store preferences endpoint, and added a global theme provider that applies saved themes and follows OS changes in system mode. Added light-theme styling and a schema migration. Apply `db/schema.sql`; production build, first-paint review and device verification remain pending.)
- [ ] 78. Playback preferences.
- [ ] 79. Notification preferences.
- [ ] 80. Remember user preferences across devices.

## 7. Database, APIs and reliability
- [ ] 81. Review and finalize Neon database schema.
- [ ] 82. Add database migrations.
- [ ] 83. Add indexes for frequently queried data.
- [ ] 84. Add proper API validation.
- [ ] 85. Add API rate limiting.
- [ ] 86. Add consistent API error responses.
- [ ] 87. Add external-service timeouts.
- [ ] 88. Add safe retry and fallback behaviour.
- [ ] 89. Add caching for AniList metadata.
- [ ] 90. Add health checks for connected services.

## 8. Security, testing and launch quality
- [ ] 91. Audit authentication and session security.
- [ ] 92. Ensure API keys remain server-side.
- [ ] 93. Add CSRF and request-origin protections where applicable.
- [ ] 94. Validate and sanitize user-provided data.
- [ ] 95. Add automated unit tests.
- [ ] 96. Add API integration tests.
- [ ] 97. Add end-to-end tests for key user journeys.
- [ ] 98. Improve accessibility and keyboard navigation.
- [ ] 99. Test mobile, tablet and desktop layouts.
- [ ] 100. Complete production launch checks, monitoring and documentation.

## Progress notes
- Existing catalogue, detail and playback work is present in the repository, but those items remain unchecked until the relevant behaviour is verified.
- Item 02 is partially implemented in the shared SiteHeader component and applied to the home, browse and anime detail pages; build/device verification is still pending.
- Item 03 adds a mobile-only menu toggle with expanded state, accessible labels and collapsible navigation links; build/device/keyboard verification is pending.
- Item 04 adds a shared footer at the root layout so it appears consistently across routes; production build and route verification are pending.
- Item 05 adds route-level loading skeletons for the homepage, browse results and anime detail pages, including reduced-motion handling; production build and route verification are pending.
- Item 06 adds a reusable accessible error panel with retry and home actions, plus route-specific error boundaries; forced-error and production build verification are pending.
- Item 07 adds a branded 404 page with home and browse recovery links; production build and unknown-route verification are pending.
- Item 08 adds the root-level global error boundary, including standalone HTML/body markup, retry/home recovery and diagnostic error digest; production build and forced-root-error verification are pending.
- Item 09 adds a global toast provider with accessible live announcements, success/error/info styles, automatic and manual dismissal; watchlist save/remove operations now provide toast feedback. Production build and interaction verification are pending.
- Item 10 adds centralized dark-theme tokens for color, spacing, radius, typography, shadows and motion, plus reusable glass surfaces, buttons, fields, chips and dividers. Production build and cross-route visual review are pending.\n- Item 11 adds a dedicated trending route using AniList TRENDING_DESC, with a responsive ranked poster grid, score/format/year metadata, five-minute cache revalidation, request timeout and catalogue fallback; navigation now opens the dedicated route. Build and live catalogue verification are pending.\n- Item 12 adds a dedicated popular route using AniList POPULARITY_DESC, with a responsive ranked poster grid, score/format/year metadata, ten-minute cache revalidation, request timeout and catalogue fallback; the shared footer links to Popular. Build and live catalogue verification are pending.\n- Item 13 adds a dedicated /seasonal route with automatic current-season/year calculation, AniList seasonal catalogue sorted by popularity, responsive ranked posters, score/format/episode metadata, 15-minute cache revalidation, request timeout and catalogue fallback; header and footer navigation now link to it. Build and live-data verification are pending.
- Watchlist API and detail-page control have been pushed; items 57–58 remain unchecked until a successful build and authenticated database-backed test.
- Start order is sequential: item 01 first, then item 02, and so on. Dependencies may be implemented together, but the tracker remains numbered.

- Item 23 adds server-rendered browse pagination using AniList pageInfo, with validated page numbers, result totals, previous/next navigation and preserved active search/filter parameters; production build and multi-page/filter verification are pending.\n- Item 22 adds local recent-search persistence in the shared search control, with an eight-entry cap, duplicate de-duplication, individual removal and clear-all; storage access is guarded for privacy modes and disabled storage. Build and browser-storage/keyboard verification are pending.\n- Item 21 adds a debounced anime suggestion endpoint and shared-header dropdown with poster/title/format/year results, loading and empty states, abortable requests and a link to full results. Build and keyboard/mobile verification are pending.\n- Item 20 adds validated multi-dimensional catalogue filters to /browse, preserving title search and allowing genre, format, season, year and minimum score to be combined; the responsive filter panel supports applying and resetting selections. Build and live-filter verification are pending.\n- Item 01 implementation commit: `31b5cb40d3c058370b40b114a36b1fdeb2bde84d`.

- Item 24 expands the anime detail route with full catalogue metadata, responsive information panels, studio and theme details, alternate titles and external reference links; build and live-data verification are pending.

- Item 25 adds an AniList-powered recommended anime rail to each detail page, with linked posters and compact metadata in a responsive grid; production build and live-data verification are pending.

- Item 26 normalizes Anivexa episode discovery into a stable provider/sub/dub shape, filters supported provider slugs, handles provider-level failures and shows source coverage in the episode browser; production build and live endpoint verification are pending.

- Item 27 hardens the server-side ani-api resolver: validates IDs/audio, bounds upstream calls, keeps the API key private, maps upstream failures safely and returns only secure HLS URLs. README documents the endpoint contract; production build and live provider verification are pending.

- Item 28 adds accessible Sub/Dub selection, remembers the audio preference on the current device, and ensures a changed selection invalidates the previous stream before resolving the requested audio track. Build and live playback checks are pending.

- Item 29 adds a quality selector (Auto/Best, 1080p, 720p, 480p and 360p), validates the requested quality server-side and forwards it to ani-api; changing quality clears the currently loaded stream. The live provider's supported quality options and production build are not yet verified.

- Item 30 hardens HLS.js playback with bounded network retries, media recovery, request timeout/retry configuration, native video error reporting, safe asynchronous initialization and complete player cleanup on stream changes. Production build and live-stream fault testing remain pending.

- Item 31 adds native HLS fallback detection for common playlist MIME types, selects native playback when supported, and reports actionable errors if neither native playback nor HLS.js is available. Browser/device verification and production build remain pending.


- Item 32 adds explicit player attaching/buffering/playing states, native media event listeners with cleanup, accessible playback failure feedback and an in-player retry action. Production build and browser/device playback verification remain pending.


- Item 33 adds next-episode navigation based on the sorted available episode list. It skips gaps, updates the selected episode and resolves the next stream in one action; production build and real-stream verification remain pending.


- Item 34 adds previous-episode navigation using the sorted available episode list. It skips gaps, updates the selected episode and resolves the earlier stream in one action; production build and real-stream verification remain pending.


- Item 35 adds configurable auto-play next episode. When playback ends, it advances to the next available episode and resolves the next stream; viewers can disable the behaviour with a preference persisted in browser storage. Production build, browser autoplay-policy and live-stream verification remain pending.


- Item 36 adds a configurable in-player intro skip. Viewers can choose a 1:00–5:00 skip point; while playback is before that point and the video duration permits it, a Skip intro button seeks forward to the configured time. The setting is stored in browser-local storage. Intro timing is deliberately user-configured because the current episode API does not provide verified intro timestamps. Production build and live-stream seeking verification remain pending.


- Item 37 adds a configurable in-player outro skip. Viewers can choose a remaining-time threshold from 0:30 to 4:00; while playback is within that threshold, the Skip outro button seeks close to the end so the normal ended event can trigger auto-play-next. The setting is stored in browser-local storage. Production build and live-stream seeking verification remain pending.


- Item 43 adds browser-local continue-watching progress per anime and authenticated Neon sync for signed-in viewers. Playback position is saved periodically, the last watched episode is restored when its episode list loads, and a Resume episode action seeks to the saved position after media metadata is available. Completed episodes clear saved progress. Apply the updated schema before relying on cross-device sync; production build and real-stream resume verification remain pending.




- Item 38 adds subtitle language selection. The player lists tracks exposed by HLS.js or the browser native text-track API, supports turning subtitles Off, and selects a provider-marked default track when available. Track availability depends on the stream provider supplying subtitle metadata. Production build and real-stream subtitle verification remain pending.


- Item 39 adds subtitle appearance controls for supported text tracks. Viewers can choose small, medium or large captions and a dark or transparent caption background; choices persist locally between visits. The styling uses the browser video cue pseudo-element, so exact rendering can vary by browser and subtitle format. Production build and device/browser verification remain pending.


- Item 40 adds a player-stage fullscreen toggle with keyboard-accessible labeling, fullscreenchange synchronization and viewport-sized video styling. Browser/device support varies; production build and fullscreen/Escape verification remain pending.


- Item 41 adds picture-in-picture playback for browsers exposing the standard Picture-in-Picture API. The control is capability-gated and tracks browser enter/leave events; production build and cross-browser/device verification remain pending.


- Item 42 adds a responsive in-player playback-speed selector with seven rate options. The selected rate is applied immediately and reapplied after media metadata loads; preference is persisted locally. Production build and real-stream/browser verification remain pending.

- Item 44 reuses the preference persistence added with Item 28: the player restores the saved Sub/Dub selection from local storage and saves subsequent changes. This is device-local rather than cross-device synchronization; build and reload verification remain pending.

- Item 45 adds explicit expired-link handling: upstream authorization/gone responses are normalized to a refreshable 410 response, while native video and unrecoverable HLS errors offer a Refresh stream action that resolves a new playlist for the selected episode. Live provider behaviour and production build remain unverified.

- Item 46 adds a dedicated passwordless registration route. New users submit a validated email address and complete account creation through the existing Auth.js email verification flow; existing users can use the same link flow to sign in. The login page now links to registration. Production build, Resend delivery and database-backed account lifecycle tests remain pending.


- Item 55 adds `/api/profile/sessions` and a responsive SessionManager to `/settings`. The API scopes every read/delete to the authenticated user, identifies the current Auth.js cookie session without exposing its token, prevents deleting the current session, and supports revoking all other active sessions. Production build and multi-device tests remain pending.


- Item 56 centralizes authenticated API identity and same-origin mutation checks in `src/lib/api-auth.ts`. Account pages continue to enforce server-side redirects, and account data APIs scope database operations to the authenticated user's ID. Browser mutations with a mismatched Origin or `Sec-Fetch-Site: cross-site` are rejected. Full production security testing remains pending.
