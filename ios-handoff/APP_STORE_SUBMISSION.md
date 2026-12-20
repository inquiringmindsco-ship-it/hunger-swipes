# Hunger Swipes 1.0 — App Store Connect Release Material

## Product page copy

**Name:** Hunger Swipes

**Subtitle:** Swipe to find your next meal

**Promotional text:** Discover real dishes from local food businesses and community food posts—one swipe at a time.

**Description:**

Hunger Swipes makes finding your next meal visual, local, and simple.

Swipe through real dishes from nearby food businesses and community food posts. Save what looks good, pass on what does not, and come back to your favorites when you are ready to eat.

Use EAT to discover dishes and EXPLORE to find local sellers. Post food you have tried, build your food profile, and keep your discoveries organized in Saved and History.

Hunger Swipes currently highlights the St. Louis area as we grow our local food community.

**Keywords:** food,restaurants,dishes,local,swipe,recipes,community,St Louis,discover,nearby

**Marketing URL:** https://hungerswipes.com

**Support URL:** https://hungerswipes.com/support

**Privacy Policy URL:** https://hungerswipes.com/privacy

**Copyright:** 2026 Inquiring Minds Limited Liability Company

## App Review notes

Hunger Swipes opens directly to Discover and supports anonymous browsing. An account is required for actions such as saving, posting, and maintaining a profile. Reviewers may use a dedicated review account supplied in App Store Connect to test authenticated features. Account deletion is available in the Profile/Account area.

The app displays user-submitted food content. Reporting, blocking, moderation, approval, and emergency-unpublish controls are implemented. Paid recipe unlocking is unavailable in the iOS app; free recipes remain available. The app does not install affiliate tracking scripts and does not currently provide delivery.

The location permission is used to show nearby food. Camera and photo-library permissions are requested only when the user chooses to post a food photo. Notification permission is user initiated.

## Privacy and retention audit

Build 19 at `d536d50` sent precise coordinates in query strings for Discover and Nearby. Posting could also send precise coordinates to the address search endpoint, which converted them into a Nominatim search bounding box. The production Vercel CLI returned 30 recent request records with path-only fields. It did not show the synthetic coordinate probe. Vercel documents search parameters in request details, so the absence of a match in the CLI does not establish that historical coordinates were never retained. The Vercel team is on Pro and its current and legacy drain endpoints both returned zero drains. [Vercel runtime logs](https://vercel.com/docs/logs/runtime)

Build 20 reduces device coordinates to two decimal places before entering app state or a network request. The approximate area is sent in a dedicated header. The backend rounds legacy coordinate parameters before querying Supabase. Nearby responses are private and uncached, the service worker skips API routes, and responses do not echo the caller's coordinates. App code does not write device coordinates to profile, engagement, or location tables. The production PostgREST schema exposed coordinate fields for places, sellers, catalog staging, and directory import centers. Their write paths store place and catalog data. Supabase query logs can receive geographic filter bounds derived from the approximate area. Historical Supabase or Nominatim logs were not inspected or erased. [Supabase log retention](https://supabase.com/docs/guides/observability/logs)

Only the “Use my location” actions in Discover and Nearby request location. The posting flow uses manual place search. Address lookup sends the user-entered place address to Nominatim without an account ID or device-derived search bounds. The app keeps city and ZIP search available with location access declined. [OpenStreetMap Foundation privacy policy](https://osmfoundation.org/wiki/Privacy_Policy)

The audit found no ad or attribution SDK, advertising identifier access, or advertising network requests wired into the release. The Impact affiliate integration is a site-verification meta tag. Food impact and impression records are first-party data used for app features and analytics. External restaurant and directions links open on user action. The production Vercel project reported no Web Analytics or Speed Insights and has no external analytics or moderation provider keys. Food photos use the manual moderation queue. Stripe checkout is excluded from the iOS runtime, and the client loads Stripe only on the web checkout path. Capacitor and Cordova declare no tracking in their manifests. The app manifest records UserDefaults reason `CA92.1` for the bundled Preferences plugin. [Capacitor privacy manifest guidance](https://capacitorjs.com/docs/v8/ios/privacy-manifest)

Use the labels for Name, Email Address, Phone Number, Physical Address, Other User Contact Info, Coarse Location, Photos or Videos, Other User Content, User ID, and Product Interaction. The disclosures include account linkage and app functionality. Product Interaction also supports analytics and personalization. User ID supports first-party analytics, and Other User Content supports personalization. Apple treats coordinates at less than three decimal places as coarse location. [Apple App Privacy definitions](https://developer.apple.com/app-store/app-privacy-details/)

## Screenshots

Apple requires at least one screenshot for iPhone with Dynamic Island (medium display). Use actual native captures at 1206 × 2622 or 1179 × 2556. Start with Discover and use real catalog content throughout.

## Release selections

- Version: 1.0
- Submitted build: 20
- Platform: iPhone only
- Minimum iOS: 15.0
- Category: Food & Drink
- Secondary category: Lifestyle (optional)
- Pricing and availability: Free in the United States
- Release: Manual after approval
- Encryption: only exempt/system-provided encryption; `ITSAppUsesNonExemptEncryption` is `NO`.
- Review contact and demo-account credentials: enter securely in App Store Connect; never commit them.

## Apple submission

Apple received iOS 1.0 Build 20 on December 10, 2026 at 12:01 a.m. Central. App Store Connect showed **Waiting for Review** for the submission and its only review item. Build processing showed **Complete**, and Apple accepted the release without a missing export-compliance flag. The listing uses the native Discover screenshot, the verified reviewer login, published App Privacy disclosures, and manual release. [App Review submission](https://appstoreconnect.apple.com/apps/6823346337/distribution/reviewsubmissions/details/12a4cd1f-5a69-4480-88e5-0b6c5055ce25)
