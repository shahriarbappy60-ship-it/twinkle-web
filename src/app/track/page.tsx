import { Suspense } from "react";
import type { Metadata } from "next";
import { TrackClient } from "@/components/track/TrackClient";

export const metadata: Metadata = {
  title: "Track Order",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[560px] mx-auto px-4 md:px-6 pt-12 text-sm text-mute">
          Loading tracker...
        </div>
      }
    >
      <TrackClient />
    </Suspense>
  );
}
