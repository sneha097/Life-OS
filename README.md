# LIFE OS

**Stop texting yourself.** PNRs, passwords, bills, where you parked, who owes you: write it once in one box, in English or Hinglish, and LIFE OS puts it in the right place in your almirah. Ask for it when you need it.

**Live:** [lifegrid-os.vercel.app](https://lifegrid-os.vercel.app). Press **Explore with sample data** to look around without signing up.

![The front page: login, and a live trial below it](docs/screenshots/front.png)

## What it does

```
Parked at B2 pillar 14                   ->  shelf     "Where did I park?" finds the newest one
wifi password is mango-42                ->  locker    encrypted before it leaves the phone
Rent 12000 due on 1st every month        ->  bills     comes back each month, with reminders
Mummy ko 1000 dene hain                  ->  money     "You owe Mummy ₹1,000"
Dinner 2400 with Rahul and Priya         ->  money     split 3 ways, ₹800 each
Passport expires on 12 March 2028        ->  bills     reminded a month, a week and a day ahead
```

- **One box for everything,** by typing, voice, camera or sharing from another app. A **Keep in** button shows where it will go, and lets you choose.
- **Shelf** for notes and photos, found again by asking. Notes can be edited.
- **Bills** with repeat bills, renewals, phone reminders at the exact time, and a morning summary.
- **Money** with a balance for each person, bill splitting, WhatsApp reminders with your UPI ID, and spending by category each month.
- **Locker and diary,** encrypted on the device, with private photos. Opens with a fingerprint or face, and a forgotten passphrase can be recovered by email.
- **Family space:** bills and notes shared with up to 8 people, joined by a one-time WhatsApp link. Everyone's own locker, shelf and money stay private.
- **Smart search** (optional): ask "when is my train?" and get an answer from your own notes, with the notes it came from.
- **A demo to look around:** "Explore with sample data" opens a shared account full of bills, money, notes, a locker and a family space. It resets every night.
- **Works like an app:** installs on a phone, saves messages offline and sends them later, and logs in with Google.

![The almirah: the box on the left, everything put away on the right](docs/screenshots/home.png)

![On a phone: choosing a place, spending by month, saving offline, and a locker photo](docs/screenshots/phone.png)

## How a message is handled

```mermaid
flowchart LR
  A[Message] --> B{Checked in the browser}
  B -- password or diary --> C[Encrypted on the device<br/>locker or diary]
  B -- card number or OTP --> X[Refused]
  B -- everything else --> D[Saved exactly as written]
  D --> E{Tested rules}
  E -- understood --> G[Put away, or one question]
  E -- unclear money --> F[Gemini copies words out]
  F --> H{Every amount, name and date<br/>really in the message?}
  H -- yes --> G
  H -- no --> I[Kept as a note]
```

1. **Rules first.** Most messages, Hinglish included, are read by tested rules in `src/core`, with no AI. The same rules run in the browser, so the box shows where a message will go while you type.
2. **AI only when needed,** and kept honest. Gemini only copies words out of a message; code turns "2k" or "dedh hazaar" into paise, and SQL works out every balance. Anything the AI quotes that isn't in the message is dropped.
3. **Mistakes are cheap.** Undo removes everything a message made. **Wrong place?** reads it again as a note, a reminder or money, and remembers what the rules got wrong.

## Engineering choices

**Privacy by design**

- Locker and diary entries, and their photos, are encrypted in the browser. The server stores only scrambled bytes.

  ```
  passphrase --PBKDF2, 600,000 rounds--> wrapping key --unlocks--> data key --AES-GCM--> entries and photos
  ```

  Each entry is tied to its own id, so entries can't be swapped or changed unnoticed. The key stays in memory and locks after five quiet minutes, or a minute away from the app.

- A forgotten passphrase doesn't lose anything, if email recovery is on. The browser adds a second lock on the data key with a random recovery key, which the server seals with its own secret. A login from an email link in the last 30 minutes unseals it. The browser opens the locker, sets a new passphrase and replaces the recovery key.

  ```
  recovery key --unlocks--> data key        (recovery key sealed on the server, AES-256-GCM)
  ```

- Pages load before they're tapped. The tab bar prefetches each page, recent pages are kept for a minute, and any save clears them. The proxy checks the login once and hands the result to the page in a signed header, so each request asks Supabase only once.

- Row-level security on every table: each query runs as the signed-in user. Uploaded files sit in a private folder per user, opened through one-minute links.
- A strict Content Security Policy, made fresh for every request with a nonce. Only scripts carrying that nonce, or loaded by them, can run, so injected code can't read an unlocked locker. HSTS, Permissions-Policy and no framing are set too.
- Daily limits per person: AI calls fall back to the rules past their limit, and saves and uploads are capped, so a script or a busy demo can't fill the database. Every query has an 8-second limit.
- Server errors are logged as one JSON line with the page and error kind, never what the user wrote.
- Fingerprint unlock uses passkeys with the WebAuthn PRF extension. The passkey returns a secret only that device can produce, after a fingerprint or face check, and HKDF turns it into a key that locks a copy of the data key. The server stores only that locked copy.

  ```
  fingerprint --passkey PRF--> device secret --HKDF--> key --unlocks--> data key
  ```

- Family space splits the work on purpose. Joining, leaving and invites run in checked server code, because someone joining can't see the family yet. Shared notes and bills run as the signed-in user, and a row-level security rule (`family_id = my_family_id()`) lets only members read or write them. Invite links work once, for 7 days, and only their SHA-256 hash is stored.
- Notes are sent to an AI only for Smart search, which is off until turned on. Turning it off deletes every vector.

**Search by meaning (RAG)**

1. Each note gets a 768-number vector from Gemini, stored in Postgres with pgvector.
2. A question is matched by words and by meaning, and the two lists are merged with reciprocal rank fusion.
3. Gemini reads the best eight notes and writes a short answer, naming the notes it used.
4. The answer is shown only if every note it names was one it was given.

**Reminders on a free plan**

QStash's free plan holds a message for 7 days at most, so reminders wait in Postgres. A daily job hands over the ones that are close, and QStash delivers each at its exact time, as a phone notification or an email.

**Cost control**

Each person has a daily AI limit, counted on the server in a table users can't read or change. Past it, LIFE OS falls back to its rules, so nothing is lost.

## Tech stack

| Part       | Used                                                                      |
| ---------- | ------------------------------------------------------------------------- |
| App        | Next.js 16 (App Router, server actions), React 19, TypeScript, Tailwind 4 |
| Data       | Supabase: Postgres with row-level security, Auth, Storage; Drizzle ORM    |
| AI         | Gemini through the Vercel AI SDK; pgvector for Smart search               |
| On a phone | Installable app, service worker, Web Push, share target, Web Speech API   |
| Background | Upstash QStash for exact-time reminders, Vercel Cron, Resend for email    |
| Security   | Web Crypto (PBKDF2, AES-GCM), Google Identity Services with a nonce       |

## Run it yourself

```bash
git clone https://github.com/sneha097/Life-OS.git
cd Life-OS
npm install
cp .env.example .env.local   # then fill in your Supabase and other keys
npm run db:migrate
npm run dev
```

| Command               | What it does                                 |
| --------------------- | -------------------------------------------- |
| `npm run dev`         | Start the app at http://localhost:3000       |
| `npm run build`       | Build for production                         |
| `npm run check`       | Format, lint, types and checks               |
| `npm run push:keys`   | Make the two keys for phone notifications    |
| `npm run db:generate` | Create a migration after changing the schema |
| `npm run db:migrate`  | Apply migrations to Supabase                 |

## Project structure

| Folder         | What lives there                                             |
| -------------- | ------------------------------------------------------------ |
| `src/core`     | Pure logic, no I/O. Runs in the browser and on the server.   |
| `src/server`   | Database, login, AI and services. Never sent to the browser. |
| `src/features` | Screens and server actions, grouped by feature.              |
| `src/app`      | Routes only.                                                 |
| `drizzle`      | Database migrations, including the access rules.             |

## Limits

LIFE OS hasn't had a security audit. Its encryption code is delivered by the server, so someone who took over the server could change it. Use a dedicated password manager for bank logins.

See the [privacy page](https://lifegrid-os.vercel.app/privacy) and [terms](https://lifegrid-os.vercel.app/terms).
