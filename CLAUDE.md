# Jom Bantu: notes for Claude (read before every task)

Also follow `AGENTS.md`: this repo syncs with Lovable.

## The goal right now: link this website to the Telegram bot

NGO coordinators post volunteer slots by chatting with the Telegram bot **@JomBantu_bot**.
Those slots must show up on this website, and volunteers must be able to book them here.
The NGO then sees the bookings in Telegram (`/mylistings`).

Full loop for the demo:
**NGO posts in Telegram → slot appears on the website → volunteer books on the website → NGO sees the booking in Telegram.**

## Two databases: read this carefully

| | Website database | Bot database |
|---|---|---|
| What | Lovable Cloud, project `fushxmicukbhypotshpl` | Jom Bantu Supabase, project `ombphuwvniofspmtmnlj` |
| Used by | This app: login, `volunteer_bookings`, wishlists, pledges, `ngo_organizations` | The Telegram bot (`supabase/functions/telegram-webhook` in the bot project, already deployed and working) |
| Client | `src/integrations/supabase/client.ts` (generated, **do not edit**) | **New** client you will create: `src/integrations/jombantu/client.ts` |

- Do **not** move or merge data between them.
- The link works like this: the website **reads published slots from the bot database** and **writes bookings into the bot database**.
- Everything else on the website keeps using Lovable Cloud as it does today.

## Bot database connection (public values, safe to commit)

```
URL:             https://ombphuwvniofspmtmnlj.supabase.co
Publishable key: sb_publishable_WPV6kb4CEihYNgxf2h65cw_YB5V9neg
```

- Hard-code these in `src/integrations/jombantu/client.ts`, not in `.env`.
  - Lovable's hosting injects its own `VITE_SUPABASE_*` env vars, which would point at the wrong database.
- The publishable key is designed to be public.
  - Row Level Security protects the data.
- **Never** use or ask for a service_role key, the bot token or any other secret.

## Bot database tables you can use (as anonymous / logged-out)

- `listings`: id, ngo_id, title, task, date (YYYY-MM-DD), start_time, end_time ("HH:MM:SS"), place, spots, age_limit (nullable), requirements (nullable), source ('web' | 'telegram'), status ('draft' | 'published'), created_at
  - Anonymous users can **SELECT** only `status = 'published'` rows whose NGO is approved.
- `ngos`: id, name, category, address, status ('pending' | 'registered'), …
  - Anonymous users can SELECT only `status = 'registered'` (approved) NGOs.
  - category is one of exactly: `Children's home`, `Elderly home`, `Animal shelter`, `Food bank`, `Environment`, `Flood relief`.
  - A listing's NGO can be embedded with `ngos(name, category, address)`.
- `bookings`: id, listing_id, name, email, phone (nullable), created_at
  - Anonymous users can **INSERT** a booking for a published listing.
  - Anonymous users **cannot SELECT** bookings.
  - So call `.insert(row)` **without** `.select()`, or the insert will fail with an RLS error.
- RPC `booked_count(_listing uuid) → integer`: anonymous users can call it to get spots taken.

The bot database is empty right now.
The UI must have good empty states, and must **not** fill gaps with fake slots.

## Tasks: do them in order and stop after each to show me what changed

1. **Client.** Create `src/integrations/jombantu/client.ts`:
   - `createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "jombantu-bot-db" } })`
   - Hand-written TypeScript types for `Listing`, `Ngo` and `NewBooking`.
   - Do not import from or change `src/integrations/supabase/*`.
2. **Data helpers.** In `src/lib/telegram-slots.ts`, write:
   - `fetchUpcomingSlots(category?)`
     - published, date ≥ today in Malaysia time (UTC+8), ordered by date then start_time
     - includes `ngos(name, category, address)`
     - filters by the NGO's category when one is given
   - `fetchSlot(id)`
   - `spotsLeft(id)` = `spots − booked_count`
   - `bookSlot({ listing_id, name, email, phone })`
     - checks spots left first
     - returns friendly errors, never raw ones
   - Use `@tanstack/react-query` like the rest of the app.
3. **Pages.**
   - `/slots`: all upcoming slots.
     - Category chips ("All" + the 6 categories).
     - Each card shows the title, NGO name, category, date (e.g. "Sat, 13 Dec"), time, place, "X of Y spots left" and a "via Telegram" tag when `source = 'telegram'`.
   - `/slots/$id`: slot detail plus a booking form (name, email, optional phone).
     - Show "Full" when there are no spots left.
     - After booking, show a success screen with the slot details, an "Add to Google Calendar" link, and "The NGO has been notified in Telegram".
     - **This route must exist.** The bot sends links like `https://subang-kindred-connect.lovable.app/slots/<id>`.
   - Home page: add a "Live volunteer slots" section showing the next 6 slots, with a "See all" link to `/slots`.
   - Navbar: add "Volunteer slots" → `/slots`, on both desktop and mobile.
   - Follow the existing design, components (`src/components/ui`) and routing style (TanStack Router file routes in `src/routes`).
   - Don't edit `routeTree.gen.ts` by hand; it regenerates.
4. **For NGOs.** On `/ngo-portal` (or a small new section), explain how to post slots from Telegram:
   - "Message @JomBantu_bot" with a button to https://t.me/JomBantu_bot
   - "Ask the Jom Bantu team for your link code, then send `/start CODE`"
   - The 3 commands: `/post`, `/mylistings`, `/manage`.
   - Leave a clearly marked placeholder for my contact details.
5. **Honest demo data.** The 20 NGOs in `src/data/subang-ngos.ts` are sample data, not real verified NGOs.
   - Wherever they appear, add a small visible "Sample" / "Demo listing" label, and don't call them "verified".
   - Don't delete them without asking me.
   - Never add more fake NGOs, slots, reviews or numbers.
6. **Check.**
   - Run `npm run build` and `npm test` and fix the errors.
   - Run `npm run dev` and check `/slots` (empty state), `/slots/some-wrong-id` (a friendly "not found"), the home page and the navbar, at 375px and 1280px wide.
7. **Commit and push** with a clear message.
   - Remind me to click **Publish → Update** in Lovable so the live site gets the changes.

## Rules

- Follow `AGENTS.md`:
  - Don't edit generated files.
  - Don't add or edit `supabase/migrations/` or `drizzle/`.
  - Never force-push or rewrite pushed history.
- If the bot database needs a change (a table, column or policy), **don't** put it in `supabase/migrations/`.
  - Write the SQL in `docs/bot-db/<name>.sql`, explain it in plain words, and stop.
  - I'll get it applied.
- No secrets in code, commits or logs.
- Mobile-first.
- Malaysia time (UTC+8) for every "today" or "upcoming" check.
- Keep the changes small and focused on linking the bot.
  - Don't restyle or refactor unrelated pages.
- Install with `npm install --legacy-peer-deps` (the project was made with bun; `framer-motion` was added manually).
- Explain what you did in simple words.
  - I'm learning, so keep it short and use bullet points.
