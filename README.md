# LIFE OS

Tell it anything. It keeps track of what you owe, what is due and what you will need to find again, and it never guesses a number.

Write the way you text, in English or Hinglish:

```
Lent Rahul 2000                          ->  Rahul owes you ₹2,000
Electricity bill 1850 due on 25 Dec      ->  a page on your bills calendar, and two reminders
Paid the electricity bill                ->  finds that bill, uses its amount and settles it
Remind me to call Mom tomorrow at 5pm    ->  an email at exactly 5 pm
What am I forgetting?                    ->  everything that's due
```

You can also add a photo or PDF of a bill. It reads the amount and due date, and you check them before anything is saved.

## How a message becomes a record

1. **Save** the message exactly as written. It can never be edited.
2. **Extract** with rules first. The AI model is called only when the rules aren't sure.
3. **Check** that every amount, name and date the AI quotes is really in the message.
4. **Resolve** amounts, dates and people with plain, tested code.
5. **Record or ask.** If anything is missing or ambiguous, ask one question.

## Why the AI never does arithmetic

The AI only copies words out of a message. Code turns "2k" into paise, and SQL calculates every balance from the transactions, so a balance can't be invented or drift out of date.

## Reminders

QStash's free plan holds a message for 7 days at most, but bills are often due later. So reminders wait in Postgres, and a daily job hands over the ones that are close. QStash then delivers each one at its exact time. Paid bills are skipped at delivery, so paying one never has to cancel anything.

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
