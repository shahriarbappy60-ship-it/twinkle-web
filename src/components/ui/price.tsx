import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/cn";

export function Price({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline whitespace-nowrap tabular-nums", className)}>
      <span className="font-bn font-bold text-[0.92em] mr-[1px]">৳</span>
      <span>{formatBDT(amount)}</span>
    </span>
  );
}
