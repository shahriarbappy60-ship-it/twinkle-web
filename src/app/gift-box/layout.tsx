import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gift Box",
  description: "Curate a Twinkle gift box of up to four essentials with ribbon and a personal note.",
};

export default function GiftBoxLayout({ children }: { children: React.ReactNode }) {
  return children;
}
