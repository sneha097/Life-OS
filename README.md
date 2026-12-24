# LIFE OS

**Stop texting yourself.** LIFE OS is one place for the things people scatter across WhatsApp chats, notes apps and diaries: PNRs, passwords, bills, where you parked and who owes you money. You write it once, in English or Hinglish, and LIFE OS files it in the right place. Later, you just ask.

**Live demo:** [lifegrid-os.vercel.app](https://lifegrid-os.vercel.app). Press **Explore with sample data** to open a ready-made account. You don't need to sign up.

![LIFE OS home on a laptop: the message box on the left, the almirah on the right](docs/screenshots/home.png)

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [How it works](#how-it-works)
- [Security](#security)
- [Performance](#performance)
- [Quality](#quality)
- [Tech stack](#tech-stack)
- [Running it locally](#running-it-locally)
- [Project structure](#project-structure)
- [Limitations](#limitations)

## The problem

Most people keep a "notes to self" chat. Over time it fills up with parking spots, Wi-Fi passwords, "lent Rahul 2000" and "rent due on the 1st". Nothing in it reminds you of anything, a search for "parking" won't find "B2 pillar 14", and passwords sit there in plain text.

LIFE OS keeps that habit of typing one line, and does the filing for you:

| You write                           | Where it goes | What happens                                       |
| ----------------------------------- | ------------- | -------------------------------------------------- |
| `Parked at B2 pillar 14`            | Shelf         | "Where did I park?" finds the newest one           |
| `wifi password is mango-42`         | Locker        | Encrypted on your device before it's saved         |
| `Rent 12000 due on 1st every month` | Bills         | Repeats every month, with a reminder on your phone |
| `Mummy ko 1000 dene hain`           | Money         | "You owe Mummy ₹1,000"                             |
| `Dinner 2400 with Rahul and Priya`  | Money         | Split three ways, ₹800 each                        |
| `Passport expires on 12 March 2028` | Bills         | Reminders a month, a week and a day before         |

## Features

**Capture**

- One message box for everything: type, speak, take a photo, upload a PDF, or share from another app.
- As you type, a **Keep in** button shows where the message will go. You can change it before saving.
- Saving works offline. Messages wait on the phone and are sent when the connection comes back.

**Organise**

- **Shelf:** notes and photos you can find again by asking a question. Notes can be edited.
- **Bills:** repeating bills, document renewals, a reminder at the exact time, and an optional morning summary.
- **Money:** a running balance with each person, splitting a bill, a WhatsApp reminder that includes your UPI ID, and spending by category for each month.
- **Locker and diary:** encrypted on the device, including photos. They open with a passphrase, a fingerprint or a face. If you forget the passphrase, an email link gets you back in without losing anything.
- **Family space:** bills and notes shared with up to 8 people, who join through a one-time link. Each person's own locker, shelf and money stay private.

**Find**

- **Smart search** (off until you turn it on): ask "when is my train?" and get an answer from your own notes, with the notes it used.
- Quick questions on the home screen: "What's due?", "Who owes me?" and "What am I forgetting?".

**Everyday app**

- Installs on a phone, with notifications, and sharing into it from other apps.
- Log in with Google or email.
- Undo, a **Wrong place?** button, full history, download of all your data, and account deletion.

![On a phone: bills, money, the family space and the locker](docs/screenshots/phone.png)

## How it works

### Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js pages] --> Crypto[Web Crypto<br/>locker and diary]
    UI --> SW[Service worker<br/>offline, push, share]
  end
  subgraph Vercel
    Proxy[Proxy<br/>login check, security headers] --> App[Server components<br/>and server actions]
    Cron[Daily job]
  end
  subgraph Supabase
    DB[(Postgres<br/>row-level security, pgvector)]
    Auth[Auth]
    Files[Storage]
  end
  UI --> Proxy
  App --> DB
  App --> Files
  Proxy --> Auth
  App --> Gemini[Gemini]
  Cron --> QStash[QStash] --> App
  App --> Push[Web Push and Resend email]
```

### How a message is read

```mermaid
flowchart LR
  A[Message] --> B{Checked in the browser}
  B -- password or diary --> C[Encrypted on the device]
  B -- card number or OTP --> X[Refused]
  B -- everything else --> D[Saved exactly as written]
  D --> E{Tested rules}
  E -- understood --> G[Filed, or one short question]
  E -- unclear --> F[Gemini copies out the words]
  F --> H{Is every amount, name and date<br/>really in the message?}
  H -- yes --> G
  H -- no --> I[Kept as a note]
```

1. **Rules come first.** Tested rules in `src/core` read most messages, Hinglish included, without any AI. The same code runs in the browser, which is how the **Keep in** button knows where a message will go before it's sent.
2. **The AI is only used when needed, and it's checked.** Gemini only copies words out of the message. Code turns "2k" or "dedh hazaar" into an amount, and SQL works out every balance. Anything the AI returns that isn't actually in the message is thrown away.
3. **Mistakes are cheap to fix.** Undo removes everything a message created. **Wrong place?** reads the message again as a note, a reminder or money.

### Smart search (RAG)

1. Each note is turned into a 768-dimension vector with Gemini embeddings and stored in Postgres with pgvector.
2. A question is matched both by keyword and by meaning. The two result lists are merged with reciprocal rank fusion.
3. Gemini writes a short answer from the eight best notes, and must name the notes it used.
4. The answer is shown only if every note it names was one it was actually given.

### Reminders on free plans

QStash's free plan can only hold a message for 7 days, so reminders are stored in Postgres. A daily job hands QStash the ones that are coming up, and QStash delivers each one at its exact time, as a phone notification or an email.

## Security

The locker holds passwords, so the design assumes the server and the network can't be fully trusted with them.

| Risk                                    | Protection                                                                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The database is leaked                  | Locker and diary entries, and their photos, are encrypted in the browser with AES-GCM. The server only ever stores encrypted bytes.                                        |
| Someone guesses the passphrase offline  | PBKDF2 with 600,000 rounds, and a separate random data key, so changing the passphrase re-encrypts one key instead of every entry.                                         |
| An entry is swapped or edited           | Each entry is bound to its own id as authenticated data, so tampering makes decryption fail.                                                                               |
| One user reads another user's data      | Row-level security on every table. Every query runs as the signed-in user, and tests check that user B can't see user A's rows.                                            |
| An injected script reads an open locker | A strict Content Security Policy with a fresh nonce on every request. Only scripts carrying that nonce, or loaded by them, can run.                                        |
| A forgotten passphrase loses everything | Optional email recovery: a second lock on the data key, sealed on the server with AES-256-GCM. It's released only after a login from an email link in the last 30 minutes. |
| A fingerprint unlock is copied          | Passkeys with the WebAuthn PRF extension. The secret never leaves the device, and the server stores only a copy of the key locked with it.                                 |
| A family invite link is shared further  | Invites work once, for 7 days, and only their SHA-256 hash is stored.                                                                                                      |
| Abuse or runaway costs                  | Daily limits per person for AI calls, saves and uploads, counted in a table users can't read or change. Every query has an 8-second time limit.                            |
| Private data in logs                    | Server errors are logged as one JSON line with the page and the kind of error, never with what the user wrote.                                                             |

HSTS, a Permissions-Policy, `nosniff` and a no-framing rule are also set on every response. Notes are sent to an AI only if the person turns on Smart search, and turning it off deletes their vectors.

## Performance

These numbers were measured on a production build:

| What                                      | Result                                                        |
| ----------------------------------------- | ------------------------------------------------------------- |
| Switching tabs on a slow phone connection | Under 0.1 s, down from 0.8 to 1.3 s                           |
| Lighthouse on a phone (front page)        | Performance 94, Accessibility 100, Best Practices 96, SEO 100 |
| Lighthouse on a laptop (front page)       | Performance 97 to 100, Accessibility 100, SEO 100             |
| Layout shift                              | 0, because fonts are self-hosted and preloaded                |

Here's how:

- Tabs prefetch their pages, and recently visited pages are kept for a minute. Saving anything clears them, so nothing out of date is shown.
- The proxy checks the login once per request and passes the result to the page in a signed header, so Supabase is asked only once.
- A page's database reads are grouped into one transaction where possible, and run in parallel.

## Quality

- **270 automated tests** in 19 files. The integration tests run real SQL, including the access rules, against an in-memory Postgres (PGlite with pgvector).
- **A reading test set of 108 English and Hinglish messages.** The rules alone currently get 100% of intents, amounts, people and dates right. `npm run check` fails if accuracy drops below the set bar.
- **Accessibility:** no violations from axe on any page, at both phone and laptop sizes (WCAG 2.2 AA rules).
- **Strict TypeScript,** with no `any`, and every server action's input validated with zod.
- `npm run check` runs formatting, lint, type checks, the tests and the reading test set.

## Tech stack

| Area       | Technology                                                                    |
| ---------- | ----------------------------------------------------------------------------- |
| App        | Next.js 16 (App Router, server actions), React 19, TypeScript, Tailwind CSS 4 |
| Data       | Supabase (Postgres, Auth, Storage), Drizzle ORM, pgvector                     |
| AI         | Gemini through the Vercel AI SDK, for reading, answers and embeddings         |
| Background | Upstash QStash, Vercel Cron, Web Push, Resend                                 |
| Security   | Web Crypto (PBKDF2, AES-GCM, HKDF), WebAuthn passkeys, a nonce-based CSP      |
| Testing    | Vitest, PGlite, axe-core, Lighthouse                                          |
| Hosting    | Vercel (Mumbai region)                                                        |

## Running it locally

You'll need Node.js 20 or newer, and a Supabase project.

```bash
git clone https://github.com/sneha097/Life-OS.git
cd Life-OS
npm install
cp .env.example .env.local   # fill in the values, as described in the file
npm run db:migrate
npm run dev                  # http://localhost:3000
```

Only the Supabase and database settings are required. Everything else is optional, and each feature switches off cleanly without its setting:

| Setting                                             | What it turns on                                  |
| --------------------------------------------------- | ------------------------------------------------- |
| `GOOGLE_GENERATIVE_AI_API_KEY`                      | AI reading for unclear messages, and Smart search |
| `QSTASH_*`                                          | Reminders at the exact time                       |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Phone notifications                               |
| `RESEND_API_KEY`                                    | Reminder emails                                   |
| `VAULT_RECOVERY_SECRET`                             | Locker recovery by email                          |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID`                      | The Google sign-in button                         |
| `DEMO_EMAIL`, `DEMO_PASSWORD`                       | The "Explore with sample data" demo               |

| Command               | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `npm run dev`         | Start the development server                              |
| `npm run build`       | Build for production                                      |
| `npm run check`       | Format, lint, type checks, tests and the reading test set |
| `npm run db:generate` | Create a migration after a schema change                  |
| `npm run db:migrate`  | Apply migrations                                          |
| `npm run push:keys`   | Make the key pair for phone notifications                 |

## Project structure

```
src/
  app/        Routes only: pages, layouts and route handlers
  features/   Screens and server actions, grouped by feature
  server/     Database, login, AI, security and services (never sent to the browser)
  core/       Plain logic with no I/O, shared by the browser and the server
drizzle/      Migrations, including the row-level security rules
tests/        Unit and integration tests
evals/        The reading test set of English and Hinglish messages
```

The code is layered on purpose. `core` doesn't import anything from `server` or `features`, which is why the rules that read a message can run in the browser too. Each `server/services` function takes an explicit context (the database, the user and the time), which makes it simple to test.

## Limitations

- **No independent security audit.** The encryption code is delivered by the server, so someone who took over the server could change it. Use a dedicated password manager for bank logins.
- **One time zone.** Reminders and dates assume India Standard Time.
- **For adults only.** The Gemini API terms don't allow apps meant for under-18s.

See the [privacy policy](https://lifegrid-os.vercel.app/privacy) and the [terms](https://lifegrid-os.vercel.app/terms).

---

Built by [Sneha Singh](https://github.com/sneha097).
