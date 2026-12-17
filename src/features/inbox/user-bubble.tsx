export function UserBubble({ text }: { text: string }) {
  return (
    <p className="ml-auto w-fit max-w-[85%] rounded-lg rounded-br-none bg-ink px-4 py-2 break-words whitespace-pre-wrap text-white">
      {text}
    </p>
  );
}
