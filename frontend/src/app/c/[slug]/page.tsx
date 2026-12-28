import type { Metadata } from "next";
import { ClinicPageScreen } from "@/features/public/components/clinic-page";
import type { ClinicPage } from "@/features/public/types";

type PageProps = { params: Promise<{ slug: string }> };

// Gives search engines the clinic's own name. The page still works when this request fails.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/public/clinics/${encodeURIComponent(slug)}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) }).catch(() => null);
  if (!response?.ok) return { title: "Clinic" };
  const clinic = (await response.json()) as ClinicPage;
  return { title: { absolute: clinic.name }, description: clinic.about?.slice(0, 160) ?? `Book a visit at ${clinic.name}`, robots: { index: true, follow: true } };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  return <ClinicPageScreen slug={slug} />;
}
