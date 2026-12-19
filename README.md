# LIFE OS

Stop texting yourself. Write anything in one box, in English or Hinglish, and it goes to the right place in your almirah. Ask for it when you need it.

```
Parked at B2 pillar 14                   ->  shelf      "Where did I park?" finds the newest one
PNR 4521890765, Mathura train on 20 Dec  ->  shelf      "PNR for 20 Dec" finds it by travel date
wifi password is mango-42                ->  locker     encrypted before it leaves the device
Dear diary, today was good               ->  diary      only you can read it
Rent 12000 due on 1st every month        ->  bills      comes back each month, with reminders
Lent Rahul 2000                          ->  money      an exact balance for each person
```

It installs on a phone like any other app. On Android, share a WhatsApp message, ticket SMS or bill straight into it.

The front page runs the real reading rules in the browser, so anyone can try it without an account.

## How a message is handled

1. **Check, in the browser.** Secrets and diary entries are stopped here and encrypted. Card numbers, OTPs and payment PINs are refused.
2. **Save** everything else exactly as written. It can be deleted but never edited.
3. **Read** it with tested rules. Only unclear messages about money go to the AI model.
4. **Check the AI.** Every amount, name and date it quotes must really be in the message.
5. **Put it away, or ask.** If something is missing, ask one question. If it isn't about money, remember it.

## Locker and diary

```
passphrase --PBKDF2, 600,000 rounds--> wrapping key --unlocks--> data key --AES-GCM--> entries
```

- The server stores only scrambled text and a locked copy of the data key.
- Each entry is tied to its own id, so entries can't be swapped or edited unnoticed.
- The key stays in memory, and the locker closes after five quiet minutes, a minute away from the app, or a refresh.
- A forgotten passphrase can't be recovered.

**Limits.** This has not had a security audit. The encryption code is delivered by the server, so someone who took over the server could change it. Use a dedicated password manager for bank logins.

## Money and reminders

The AI only copies words out of a message. Code turns "2k" into paise, and SQL works out every balance, so a balance can't be invented.

Money that hasn't moved yet counts too: "Mummy ko 1000 dene hain" is "you owe Mummy ₹1,000" until it's paid back. Documents that expire, such as a passport, are reminded a month, a week and a day ahead. Each morning at 8, people with notifications on get one summary of what's due that day.

A person's page can open WhatsApp with a polite "please pay me back" and the user's UPI ID. LIFE OS never sends it or touches the money: the user picks the chat and presses send.

Reminders wait in Postgres, because QStash's free plan holds a message for 7 days at most. A daily job hands over the ones that are close, and QStash delivers each at its exact time: as a phone notification, or by email if the user has none turned on. Finished bills are skipped at delivery.

## Asking

"Where did I park?" first searches by words, with tested ranking and no AI. People who turn on **Smart search** in Account also get search by meaning:

1. Each shelf, bill and money note gets a vector from Gemini, stored with pgvector. Locker and diary entries never leave the device unencrypted, so they're never searched.
2. A question is matched by words and by meaning, and the two lists are merged with reciprocal rank fusion.
3. Gemini reads the best eight notes and writes a short answer, naming the notes it used.
4. The answer is shown only if every note it names was one it was given. Otherwise the word matches stand alone.

Turning Smart search off deletes every vector.

## More everyday things

- **Edit a note.** The message as first written stays as the record; the note shows, and is searched by, its new words.
- **Split a bill.** "Dinner 2400 with Rahul and Priya" saves your share as spending and what each person owes. Paise that don't divide stay with you.
- **Spending by month.** Each expense gets a category from its words (food, groceries, travel and so on), with a comparison to the month before.
- **Private photos.** A locker or diary photo is encrypted on the device with the same key as the entry, then stored as opaque bytes in a separate bucket. The server can't open it.
- **Offline.** A message written without internet waits in the browser and is sent, in order, when the connection comes back.

## Fixing mistakes

**Wrong place?** under a reply undoes what was made and reads the message again as a note, a reminder or money, asking for anything missing. The draft keeps `movedFrom`, so each correction is a sentence the rules can learn from.

## On the phone

`public/sw.js` runs in the background and does three things: shows a page when there's no internet, receives shared items, and shows notifications. Shared items wait on the device until the app has checked them, because one could be a password. Private pages are never stored offline.

## Structure

| Folder           | What lives there                                               |
| ---------------- | -------------------------------------------------------------- |
| `src/core`       | Pure logic, no I/O. Runs in the browser, the server and tests. |
| `src/server`     | Database, login, AI and services. Never sent to the browser.   |
| `src/features`   | Screens and server actions, grouped by feature.                |
| `src/app`        | Routes only.                                                   |
| `tests`, `evals` | Unit, database and security tests, and the golden message set. |

## Commands

| Command                | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | Start the app at http://localhost:3000          |
| `npm test`             | All tests. Needs no accounts or Docker.         |
| `npm run eval`         | Golden set with rules only                      |
| `npm run eval -- --ai` | Golden set with the AI model (needs an API key) |
| `npm run check`        | Everything CI runs, except the build            |
| `npm run push:keys`    | Make the two keys for phone notifications       |
| `npm run db:generate`  | Create a migration after changing the schema    |
| `npm run db:migrate`   | Apply migrations to Supabase                    |

Copy `.env.example` to `.env.local` and fill it in before the first run.
