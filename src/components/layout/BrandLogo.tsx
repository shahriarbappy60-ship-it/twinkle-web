import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";

export function BrandLogo({
  className,
  showTagline = false,
}: {
  className?: string;
  showTagline?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2.5 shrink-0 group", className)}
      aria-label="Twinkle home"
    >
      <span className="relative w-9 h-9 rounded-xl overflow-hidden bg-[#657dbb] ring-1 ring-black/5 dark:ring-white/10 shadow-[var(--shadow-xs)] shrink-0 transition-transform duration-300 group-hover:scale-105">
        <Image
          src="/brand/twinkle-mark.png"
          alt=""
          width={72}
          height={72}
          priority
          className="w-full h-full object-cover"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display font-semibold text-[1.32rem] tracking-[-0.025em] text-ink">
          Twinkle
        </span>
        {showTagline && (
          <span className="text-[10.5px] font-medium text-mute tracking-[0.02em] mt-0.5">
            Where Love Begins
          </span>
        )}
      </span>
    </Link>
  );
}
