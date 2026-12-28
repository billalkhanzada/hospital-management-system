"use client";
import { useCurrentUser } from "@/features/auth/hooks";
import { logoUrl } from "@/features/public/service";
import { useText } from "@/i18n/use-text";

// The clinic's name, logo and tax numbers at the top of printed papers.
export function Letterhead({ showTax = false }: { showTax?: boolean }) {
  const { say } = useText();
  const { organization: clinic } = useCurrentUser();
  return (
    <header className="mb-6 flex items-start justify-between gap-6 border-b-2 border-brand pb-4">
      <div>
        <p className="text-xl font-bold">{clinic.name}</p>
        <p className="text-sm text-ink-soft">{[clinic.address, clinic.phone, clinic.email].filter(Boolean).join(", ")}</p>
        {showTax && (clinic.taxNumber || clinic.salesTaxNumber) && <p className="mt-1 text-sm">{clinic.taxNumber && `${say("NTN")} ${clinic.taxNumber}`}{clinic.taxNumber && clinic.salesTaxNumber && ", "}{clinic.salesTaxNumber && `${say("STRN")} ${clinic.salesTaxNumber}`}</p>}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- the API serves the logo */}
      {clinic.hasLogo && <img src={logoUrl(clinic.slug)} alt="" className="max-h-16 max-w-44 object-contain" />}
    </header>
  );
}
