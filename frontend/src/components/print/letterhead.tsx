"use client";
import { useCurrentUser } from "@/features/auth/hooks";
import { logoUrl } from "@/features/public/service";
import { useText } from "@/i18n/use-text";

// The clinic's logo and name, with the branch the patient visited, at the top of printed papers.
export function Letterhead({ branchId, showTax = false }: { branchId?: string; showTax?: boolean }) {
  const { say } = useText();
  const { organization: clinic } = useCurrentUser();
  const branch = clinic.branches.find((item) => item.id === branchId);
  const place = branch ?? clinic;
  const taxes = [clinic.taxNumber && `${say("NTN")} ${clinic.taxNumber}`, clinic.salesTaxNumber && `${say("STRN")} ${clinic.salesTaxNumber}`].filter(Boolean);
  return (
    <header className="mb-7 border-t-4 border-brand pt-5 print:[print-color-adjust:exact]">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 border-b border-line pb-5">
        <div className="flex min-w-0 items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- the API serves the logo */}
          {clinic.hasLogo && <img src={logoUrl(clinic.slug)} alt="" className="max-h-16 max-w-40 object-contain" />}
          <div className="min-w-0"><p className="text-xl leading-tight font-bold text-brand">{clinic.name}</p>{branch && <p className="mt-0.5 font-semibold">{branch.name}</p>}</div>
        </div>
        <address className="max-w-72 text-sm text-ink-soft not-italic sm:text-end">
          {[place.address, place.city].filter(Boolean).join(", ") && <p>{[place.address, place.city].filter(Boolean).join(", ")}</p>}
          {place.phone && <p>{say("Phone")} <span dir="ltr">{place.phone}</span></p>}
          {(place.whatsapp ?? clinic.whatsapp) && <p>WhatsApp <span dir="ltr">{place.whatsapp ?? clinic.whatsapp}</span></p>}
          {(place.email ?? clinic.email) && <p>{place.email ?? clinic.email}</p>}
          {showTax && taxes.length > 0 && <p className="mt-1 text-ink">{taxes.join(", ")}</p>}
        </address>
      </div>
    </header>
  );
}

// The last lines of a printed paper. Branches stand side by side in alphabetical order.
export function PaperFooter() {
  const { say } = useText();
  const { organization: clinic } = useCurrentUser();
  const open = clinic.branches.filter((branch) => branch.isActive);
  return (
    <footer className="mt-10 border-t border-line pt-3 text-[0.8125rem] text-ink-soft break-inside-avoid">
      {open.length > 1 && <p>{say("Our branches")}: {open.map((item) => item.name).join(", ")}</p>}
      <p>{[clinic.website, clinic.licenseNumber && `${say("Licence")} ${clinic.licenseNumber}`].filter(Boolean).join(", ")}</p>
    </footer>
  );
}
