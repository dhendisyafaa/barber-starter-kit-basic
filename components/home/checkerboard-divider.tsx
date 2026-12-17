interface CheckerboardDividerProps {
  variant?: "default" | "crimson" | "blue";
  className?: string;
}

export function CheckerboardDivider({
  className = "",
}: CheckerboardDividerProps) {
  return (
    <div
      className={`h-px w-full border-t border-border ${className}`}
      role="presentation"
    />
  );
}
