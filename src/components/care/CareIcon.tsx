import { Backpack, Droplets, Layers, Moon, Shirt, Sparkles, Utensils } from "lucide-react";
import type { CareIconName, CareSlug } from "@/data/care";

/**
 * Calm, Twinkle-harmonious pastel tints per care topic (Light & Dark safe).
 */
export const CARE_TOPIC_TINT: Record<CareSlug, string> = {
  sleep: "bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/18 dark:text-indigo-200",
  bath: "bg-sky-500/12 text-sky-700 dark:bg-sky-400/18 dark:text-sky-200",
  diapering: "bg-teal-500/12 text-teal-700 dark:bg-teal-400/18 dark:text-teal-200",
  dressing: "bg-rose-500/12 text-rose-700 dark:bg-rose-400/18 dark:text-rose-200",
  feeding: "bg-amber-500/14 text-amber-800 dark:bg-amber-400/18 dark:text-amber-200",
  play: "bg-violet-500/12 text-violet-700 dark:bg-violet-400/18 dark:text-violet-200",
  outings: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-200",
};

export function CareIcon({
  name,
  className = "w-5 h-5",
}: {
  name: CareIconName;
  className?: string;
}) {
  switch (name) {
    case "moon":
      return <Moon className={className} strokeWidth={1.75} />;
    case "drop":
      return <Droplets className={className} strokeWidth={1.75} />;
    case "layers":
      return <Layers className={className} strokeWidth={1.75} />;
    case "shirt":
      return <Shirt className={className} strokeWidth={1.75} />;
    case "sparkles":
      return <Sparkles className={className} strokeWidth={1.75} />;
    case "backpack":
      return <Backpack className={className} strokeWidth={1.75} />;
    case "utensils":
      return <Utensils className={className} strokeWidth={1.75} />;
  }
}
