import { cn } from "@/lib/cn";

/** Subtle 5-petal daisy blossom echoing the Twinkle logo botanical detail. */
export function DaisyMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("w-5 h-5 fill-current", className)}
    >
      <ellipse cx="16" cy="7.5" rx="3.4" ry="5.2" />
      <ellipse cx="24.2" cy="13.4" rx="3.4" ry="5.2" transform="rotate(72 24.2 13.4)" />
      <ellipse cx="21" cy="22.8" rx="3.4" ry="5.2" transform="rotate(144 21 22.8)" />
      <ellipse cx="11" cy="22.8" rx="3.4" ry="5.2" transform="rotate(-144 11 22.8)" />
      <ellipse cx="7.8" cy="13.4" rx="3.4" ry="5.2" transform="rotate(-72 7.8 13.4)" />
      <circle cx="16" cy="16" r="2.6" className="fill-surface" />
    </svg>
  );
}

/** Tiny paired baby footprints echoing the logo's "Where Love Begins" emblem. */
export function FootprintMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      aria-hidden="true"
      className={cn("w-5 h-5 fill-current", className)}
    >
      <ellipse cx="9.2" cy="16.2" rx="3.2" ry="5.4" transform="rotate(-14 9.2 16.2)" />
      <circle cx="6.2" cy="9.2" r="1.1" />
      <circle cx="8.6" cy="8.2" r="1.0" />
      <circle cx="11.0" cy="8.7" r="0.9" />
      <ellipse cx="19.0" cy="18.2" rx="3.0" ry="5.0" transform="rotate(14 19.0 18.2)" />
      <circle cx="16.8" cy="11.2" r="0.9" />
      <circle cx="19.2" cy="10.6" r="1.0" />
      <circle cx="21.6" cy="11.6" r="1.1" />
    </svg>
  );
}
