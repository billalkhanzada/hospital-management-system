import { logoUrl } from "@/features/public/service";
import { cn } from "@/utils/cn";
import { brandStyle } from "@/utils/brand";

type Mark = { name: string; slug: string; brandColor: string; hasLogo: boolean };

// The clinic's logo, or its first letter in the brand color.
export function ClinicMark({ clinic, isLarge }: { clinic: Mark; isLarge?: boolean }) {
  const size = isLarge ? "size-14 text-xl" : "size-9 text-sm";
  // eslint-disable-next-line @next/next/no-img-element -- the API serves the logo
  if (clinic.hasLogo) return <img src={logoUrl(clinic.slug)} alt="" className={cn("shrink-0 rounded-control bg-white object-contain ring-1 ring-line", size)} />;
  return <span style={brandStyle(clinic.brandColor)} className={cn("grid shrink-0 place-items-center rounded-control bg-brand font-bold text-on-brand", size)} aria-hidden>{clinic.name.charAt(0).toUpperCase()}</span>;
}
