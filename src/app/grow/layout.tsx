import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Grow With Me",
  description: "Match calm baby essentials and care guides to your child's age stage.",
};

export default function GrowLayout({ children }: { children: React.ReactNode }) {
  return children;
}
