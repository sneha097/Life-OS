export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="font-semibold text-berry">
      {children}
    </p>
  );
}
