import type { Metadata } from "next";
import { FeedbackLinkScreen } from "@/features/public/components/feedback-link";

export const metadata: Metadata = { title: "Feedback" };

export default function Page() {
  return <FeedbackLinkScreen />;
}
