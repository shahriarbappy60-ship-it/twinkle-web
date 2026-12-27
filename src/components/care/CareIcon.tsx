import { Backpack, Droplets, Layers, Moon, Shirt, Sparkles, Utensils } from "lucide-react";
import type { CareIconName } from "@/data/care";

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
