import { redirect } from "next/navigation";
import { HOME } from "@/lib/site";

export default function HomePage() {
  redirect(HOME);
}
