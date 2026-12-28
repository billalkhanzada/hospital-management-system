import type { Metadata } from "next";
import { LocationsScreen } from "@/features/locations/components/locations-screen";

export const metadata: Metadata = { title: "Locations" };

export default function Page() {
  return <LocationsScreen />;
}
