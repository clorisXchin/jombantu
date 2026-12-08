# Jom Bantu 🤝

**"Jom Bantu" means "Let's help" in Bahasa Melayu.**

Jom Bantu helps Malaysian NGOs find and manage volunteers in one place, instead of chasing people in WhatsApp groups.
It has two parts:

1. **A website** (phone + desktop) where volunteers find short volunteer slots and book them.
2. **A Telegram bot, [@JomBantu_bot](https://t.me/JomBantu_bot)**, so NGO coordinators who aren't comfortable with websites can post a volunteer slot just by chatting.

| | Link |
|---|---|
| 🌐 Live website | https://jombantu.vercel.app |
| 🤖 Telegram bot | https://t.me/JomBantu_bot |
| 🎬 2-min demo video |https://youtu.be/jp-TH56CZKw|

Built for the **ILMUcode Jom Bina hackathon** (YTL AI Labs), 1–8 Dec 2026.

---

## Who it's for

**Small NGO coordinators** (children's homes, elderly homes, animal shelters, food banks), often older staff who live in WhatsApp, and the **volunteers** who want to help but can't commit to fixed schedules.

### Proof of use
- **NGO:** _name of the real NGO that used it_
- **What they did:** _e.g. linked their Telegram, posted "Food packing, 12 Dec, 9am, 10 volunteers" with the bot_
- **Result:** _e.g. X volunteers booked through the website_
- **Screenshots:** _add to `/docs/proof/`_

---

## The problem

1. **NGOs can't find enough volunteers.**
   - Malaysia's volunteer rate is **below the ~3% international average** for people aged 15+ (DOSM / ILMIA, *An Introduction to Volunteerism in Malaysia*, 2021).
   - People want flexibility: "flexibility over how much time they commit" is the **#1 thing (30%)** that would get non-volunteers to start (NCVO, *Time Well Spent*, UK, 2023).
2. **Volunteer info is buried in WhatsApp groups.**
   - Coordinators scroll chats to find out who's coming, with no list and no records.
3. **NGOs don't know how to write a posting that gets noticed.**
   - Posts are vague ("Need help this weekend!") and get ignored.

**Why Telegram?** Only **6.5% of older Malaysians use the internet daily**, but **over 70% have chat apps** on their phones (Digital Health / PMC, 2023).
Chat is what coordinators already know.

---

## How it works

```mermaid
flowchart LR
    A[NGO coordinator] -- "/post in Telegram<br/>8 quick questions" --> B["🤖 @JomBantu_bot"]
    B -- saves slot --> C[("Jom Bantu database")]
    C -- published slots --> D["🌐 Website /slots"]
    E[Volunteer on phone] -- browses & books --> D
    D -- booking saved --> C
    C -- "/mylistings shows who booked" --> A
```

1. **The NGO posts a slot.**
   - It messages the bot `/post` and answers 8 short questions: activity, task, date, time, place, number of volunteers, age limit, and what to bring.
   - It sees a preview and taps **✅ Publish**.
   - The bot asks clear questions, so every posting has the details volunteers need (problem 3).
2. **The slot appears on the website** straight away, at `/slots`, tagged "via Telegram".
3. **A volunteer books it.**
   - They browse by category, see "X of Y spots left", and book with name + email (+ phone).
   - When a slot is full, it says **Full** (first come, first served).
4. **The volunteer adds it to Google Calendar** with one tap from the success screen.
5. **The NGO sees everyone in one list.**
   - It sends `/mylistings` in Telegram, with no WhatsApp scrolling (problem 2).
6. **The NGO can edit or remove a slot** with `/manage`.
   - "Delete" hides the slot but keeps the booking records.

### Telegram bot commands

| Command | What it does |
|---|---|
| `/start CODE` | Links the NGO's Telegram to its verified NGO account |
| `/post` | Posts a new volunteer slot (8 questions → preview → Publish) |
| `/mylistings` | Shows upcoming slots and how many people booked |
| `/manage` | Edits (title, task, date, time, place, spots) or deletes a slot |
| `/cancel` | Stops what you're doing |
| `/help` | Shows the command list |

Only **approved NGOs** can publish.
An NGO that is still pending can link its Telegram account, but can't post until an admin approves it.

---

## Features on the website

- **Volunteer slots** (`/slots`, `/slots/:id`):
  - Live slots posted by NGOs, with category filters, spots left, booking and an "Add to Google Calendar" link.
- **NGO map & directory** (`/`, `/ngos`):
  - Map of Subang Jaya with NGO cards by category.
  - ⚠️ The 20 NGOs here are **sample data for the demo** and are labelled "Sample" on the site.
- **Volunteer calendar** (`/calendar`): booked shifts, QR check-in and one-tap cancel.
- **NGO portal** (`/ngo-portal`):
  - NGO sign-up with registration details.
  - A guide to posting from Telegram.
- **NGO dashboard** (`/ngo-dashboard`):
  - Bookings, item wishlist & pledges, CSV export.
  - AI tools (Claude) that turn a WhatsApp message into a needs list and draft a bilingual impact report.

---

## Tech stack

| Part | Tech |
|---|---|
| Website | React + TypeScript, TanStack Start/Router, Vite, Tailwind CSS, shadcn/ui, Framer Motion |
| Built with | [Lovable](https://lovable.dev), then edited in VS Code with Claude Code |
| Hosting | [Vercel](https://vercel.com), auto-deploys from the `main` branch on GitHub |
| Map | Leaflet + OpenStreetMap (free, no API key) |
| Website data & login | Lovable Cloud (Supabase) |
| Bot + volunteer slots data | Supabase (Postgres with Row Level Security, Edge Functions on Deno) |
| Bot | Telegram Bot API (webhook) |
| AI | Claude via the Lovable AI Gateway (server-side only) |

### Architecture

```mermaid
flowchart TB
    subgraph Telegram
        T[NGO coordinator] <--> BOT["@JomBantu_bot"]
    end
    BOT -- webhook + secret token --> EF["Supabase Edge Function<br/>telegram-webhook"]
    EF --> DB[("Jom Bantu Supabase<br/>ngos · listings · bookings · link_codes")]
    WEB["Website<br/>jombantu.vercel.app"] -- "read published slots<br/>insert bookings (publishable key + RLS)" --> DB
    WEB --> LC[("Lovable Cloud<br/>login · calendar · wishlist · NGO portal")]
```

- The website reads and writes the slots database with a **public (publishable) key only**.
  - Row Level Security decides what anyone can see or do.
  - Visitors can only see **published** slots from **approved** NGOs, and can only **add** a booking.
  - They can never read other people's bookings.
- The bot's secret token, webhook secret and service key live only in **Supabase Edge Function secrets**, never in this repo.
- Telegram requests are checked with a secret header before the bot does anything.

---

## Run it locally

You need **Node.js 20+**.

```sh
git clone https://github.com/clorisXchin/jombantu.git
cd jombantu
npm install --legacy-peer-deps
npm run dev
```

Open http://localhost:8080.

Other commands:

```sh
npm run build   # production build
npm test        # unit tests (Vitest)
npm run lint    # ESLint
```

### Deploy the Telegram bot (for maintainers)

The bot runs as a Supabase Edge Function called `telegram-webhook`.

1. Create a bot with [@BotFather](https://t.me/BotFather).
2. In Supabase → Edge Functions → Secrets, add `TELEGRAM_BOT_TOKEN`, `TELEGRAM_SECRET` (letters, numbers, `_` and `-` only) and `SITE_URL`.
3. Deploy:
   ```sh
   npx supabase functions deploy telegram-webhook --no-verify-jwt --project-ref <your-project-ref>
   ```
4. Point Telegram at it by opening this in a browser (with your own values):
   ```
   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<project-ref>.supabase.co/functions/v1/telegram-webhook&secret_token=<TELEGRAM_SECRET>
   ```

Never commit the bot token or secrets.

---

## Project structure

```
src/
  routes/                 pages (TanStack file routes)
    slots.index.tsx       all volunteer slots
    slots.$id.tsx         slot details + booking
    ngo-portal.tsx        NGO sign-up + Telegram guide
    ngo-dashboard.tsx     NGO dashboard
  integrations/jombantu/  client for the bot/slots database
  lib/telegram-slots.ts   fetch slots, spots left, book a slot
  components/             SlotCard, TelegramPostingGuide, Navbar, UI kit
  data/subang-ngos.ts     sample NGO data (demo only)
```

---

## What's next

- An AI "type it in one message" mode for the bot (e.g. *"Need 10 volunteers, 12 Dec, 9am, food packing"*).
- A Telegram alert to the NGO the moment someone books.
- Replacing the sample NGOs with real, admin-verified NGOs.
- Volunteer hour certificates for CVs and LinkedIn.

---

## Sources

- DOSM / ILMIA, *An Introduction to Volunteerism in Malaysia*, 2021: https://v1.dosm.gov.my/v1/uploads/files/6_Newsletter/Newsletter%202021/DOSM_ILMIA_2_2021_SERIES_43.pdf
- NCVO, *Time Well Spent 2023: volunteering barriers and enablers*: https://www.ncvo.org.uk/news-and-insights/news-index/time-well-spent-2023/volunteering-barriers-enablers/
- Digital Health / PMC, 2023: https://pmc.ncbi.nlm.nih.gov/articles/PMC10588420

---

_Team: CloKei the explorers · Made in Malaysia for the ILMUcode Jom Bina hackathon.
