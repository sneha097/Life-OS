# LIFE OS

Tell it anything. It keeps track of what you owe, what is due and what you will need to find again, and it never guesses a number.

**Phase 1:** write money messages in English or Hinglish and get an exact ledger for each person.

```
Lent Rahul 2000
Rahul ko kal 500 diye the dinner ke liye
Got 1000 back from Rahul
What's my history with Rahul?   ->   Rahul owes you ₹1,000
```

## How a message becomes a record

1. **Save** the message exactly as written. It can never be edited.
2. **Extract** with rules first. The AI model is called only when the rules aren't sure.
3. **Check** that every amount, name and date the AI quotes is really in the message.
4. **Resolve** amounts, dates and people with plain, tested code.
5. **Record or ask.** If anything is missing or ambiguous, ask one question.

## Why the AI never does arithmetic

The AI only copies words out of a message. Code turns "2k" into paise, and SQL calculates every balance from the transactions, so a balance can't be invented or drift out of date.

## Structure

| Folder           | What lives there                                                |
| ---------------- | --------------------------------------------------------------- |
| `src/core`       | Pure logic: money, dates, extraction, resolution. No I/O.       |
| `src/server`     | Database, login, AI model and services. Never sent to browsers. |
| `src/features`   | Screens and server actions, grouped by feature.                 |
| `src/app`        | Routes only.                                                    |
| `tests`, `evals` | Unit and database tests, and the golden message set.            |

## Commands

| Command                | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | Start the app at http://localhost:3000          |
| `npm test`             | Unit, database and row-level security tests     |
| `npm run eval`         | Golden set with rules only                      |
| `npm run eval -- --ai` | Golden set with the AI model (needs an API key) |
| `npm run check`        | Everything CI runs, except the build            |
| `npm run db:generate`  | Create a migration after changing the schema    |
| `npm run db:migrate`   | Apply migrations to Supabase                    |

Copy `.env.example` to `.env.local` and fill it in before the first run.
