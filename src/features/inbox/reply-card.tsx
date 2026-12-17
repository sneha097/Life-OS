import { BalanceList } from "@/features/people/balance-list";
import { LedgerCard } from "@/features/people/ledger-card";
import type { Reply } from "@/server/services/feed";
import { QuestionCard } from "./question-card";
import { SavedCard } from "./saved-card";

export function ReplyCard({
  inputId,
  reply,
}: {
  inputId: string;
  reply: Reply;
}) {
  switch (reply.type) {
    case "saved":
      return <SavedCard inputId={inputId} transaction={reply.transaction} />;
    case "question":
      return (
        // The key clears the form when one question follows another.
        <QuestionCard
          key={reply.question.field}
          inputId={inputId}
          question={reply.question}
        />
      );
    case "person_history":
      return <LedgerCard ledger={reply.ledger} />;
    case "who_owes":
      return reply.balances.length > 0 ? (
        <BalanceList balances={reply.balances} />
      ) : (
        <p>Everyone is settled. Nobody owes you, and you owe nobody.</p>
      );
    case "undone":
      return <p className="text-muted">Undone. Nothing is recorded.</p>;
    case "message":
      return <p className="max-w-prose">{reply.text}</p>;
  }
}
