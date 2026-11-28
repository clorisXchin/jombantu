# Hulur Build Roadmap

- [x] Analyze brief (`NGO_volunteer_and_needs_platform.md`) and demo (`Hulur_demo.mp4`)
- [x] Enable Lovable Cloud, Email/Google/Lovable Auth, and Google Maps Platform connector
- [x] Run database migration (`profiles`, `user_roles`, `ngo_invitations`, `volunteer_bookings`, `ngo_wishlist_items`, `item_pledges`)
- [x] Generate editorial NGO photography in `src/assets/ngos/`
- [x] Configure Minimalist Premium Obsidian + Electric Blue design system (`src/styles.css`) and Geist/Inter typography
- [x] Create 20 Subang Jaya NGOs dataset with coordinates, categories, images, and shift templates
- [x] Implement Claude Sonnet 5.5 server functions (WhatsApp Needs Parser & Bilingual Impact Report Drafter) + NGO Portal registration server function
- [x] Build Google Maps Subang Jaya discovery home page (`/`) with interactive markers and category filters
- [x] Build 20 Subang Jaya NGOs directory (`/ngos`) with category labels, images, "Check out more" and "Volunteer Check-In" buttons
- [x] Build NGO Detail & Live Wishlist page (`/ngos/$slug`) and Volunteer Calendar Day + Time Slot booking page (`/ngos/$slug/book`)
- [x] Build Volunteer Calendar page (`/calendar`) with signed-up shifts, QR check-in, one-tap cancel, and verified certificates
- [x] Build NGO Portal Auth & Registration (`/ngo-portal`) requiring CLBG registration ID, phone, PIC name, NGO description, official links, and email
- [x] Build NGO-Only Report & Tracking Dashboard (`/ngo-dashboard`) with Recharts analytics, donation receipt confirmation, CSV export, and Claude AI tools
- [x] Build Volunteer Auth (`/auth`) and Password Reset (`/reset-password`) pages
- [x] Add unit tests for core domain rules (`src/test/hulur-domain.test.ts` — 6/6 passing)
- [x] Inspect live app end-to-end in Playwright (map, 20 NGOs, shift booking, calendar, NGO portal & report dashboard, Claude AI needs parser)