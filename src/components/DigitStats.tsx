import { cn } from "@/lib/utils";

type Props = {
  percents: number[];
  currentDigit: number;
  selectable?: boolean;
  selected?: number | null;
  onSelect?: (digit: number) => void;
};

export function DigitStats({ percents, currentDigit, selectable, selected, onSelect }: Props) {
  const max = Math.max(...percents);
  const min = Math.min(...percents);

  return (
    <div className="grid grid-cols-10 gap-1">
      {percents.map((p, digit) => {
        const isCurrent = digit === currentDigit;
        const isSelected = selected === digit;
        const Tag = selectable ? "button" : "div";
        return (
          <Tag
            key={digit}
            {...(selectable ? { type: "button" as const, onClick: () => onSelect?.(digit) } : {})}
            className={cn(
              "flex flex-col items-center rounded-lg py-1.5 transition-colors",
              isSelected && "bg-primary/15 ring-1 ring-primary",
              selectable && !isSelected && "hover:bg-surface",
            )}
          >
            <span
              className={cn(
                "text-sm font-semibold tabular",
                isCurrent ? "text-rise" : isSelected ? "text-primary" : "text-foreground",
              )}
            >
              {digit}
            </span>
            <span
              className={cn(
                "text-[10px] tabular",
                p === max ? "text-rise" : p === min ? "text-fall" : "text-muted-foreground",
              )}
            >
              {p.toFixed(1)}%
            </span>
            <span
              className={cn(
                "mt-0.5 h-0.5 w-4 rounded-full",
                isCurrent ? "bg-rise" : "bg-transparent",
              )}
            />
          </Tag>
        );
      })}
    </div>
  );
}
