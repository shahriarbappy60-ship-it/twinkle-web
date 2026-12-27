import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hospital Checklist",
  description: "Track newborn hospital essentials and add ready items straight to your bag.",
};

export default function ChecklistLayout({ children }: { children: React.ReactNode }) {
  return children;
}
