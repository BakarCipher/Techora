# Techora redesign implementation

Work in the existing Next.js/Prisma application; retain product, checkout, inventory, promotion, content, and reporting behavior.

1. Added an idempotent, environment-only local administrator, username login, and server-enforced initial-password rotation. Authentication redirects use the verified sign-in result rather than incoming cookies that predate the new session.
2. Replaced uncoordinated dropdowns with one controlled header overlay, outside/scroll/Escape dismissal, keyboard focus, and inert exiting panels. Cart, mobile navigation, filters, and sidebar use accessible dialogs. Reopening after a URL change uses visible state, avoiding a stale hidden state that consumed the first click. Scroll dismissal compares actual scroll position so queued unchanged-position events cannot immediately close a newly opened menu.
3. Applied an off-white/graphite/electric-blue design, self-hosted Manrope, generated photographic demo concepts, product cards, shared button variants, stable-width pending states, storefront sections, and a separate responsive admin shell. Existing database-backed workflows remain in place.
4. Added administrator, keyboard, dismissal, interrupted-animation, and responsive regression tests. Expanded commerce checks with wishlist state, actual browser downloads, filter clearing, and removal of an archived product from a cart. Account, review, moderation, and cart forms now surface mutation errors and pending feedback.

Local bootstrap credentials live only in ignored server environment configuration. Public seeds, client bundles, documentation, and logs must not contain the initial password. Production bootstrap is disabled unless explicitly enabled with production-only administrator environment variables. Rerunning bootstrap never resets an existing password or its rotation state.
