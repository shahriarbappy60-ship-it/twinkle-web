import type { Metadata } from "next";
import { CareHubClient } from "@/components/care/CareHubClient";

export const metadata: Metadata = {
  title: "Care",
  description:
    "Calm, step-by-step baby care guides—safer sleep, bath time, diapering, dressing, play and safe outings—matched with essentials.",
};

export default function CarePage() {
  return <CareHubClient />;
}
