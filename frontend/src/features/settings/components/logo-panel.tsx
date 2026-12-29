"use client";
import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/ui/file-upload";
import { Panel } from "@/components/ui/panel";
import { KEYS } from "@/constants/query-keys";
import { useCurrentUser } from "@/features/auth/hooks";
import { logoUrl } from "@/features/public/service";
import { useSave } from "@/hooks/use-save";
import { useText } from "@/i18n/use-text";
import { toast } from "@/stores/toast-store";
import { saveLogo } from "../service";

export function LogoPanel() {
  const { say } = useText();
  const { slug, hasLogo } = useCurrentUser().organization;
  const save = useSave({ save: saveLogo, refresh: [KEYS.me], success: "Logo saved" });
  const page = `${window.location.origin}/c/${slug}`;
  const copy = (): void => { void navigator.clipboard.writeText(page).then(() => toast.success("Link copied")).catch(() => toast.error("Copying is blocked. Select the link and copy it.")); };
  return (
    <Panel title="Logo and web page" className="mt-5">
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element -- the API serves the logo */}
          {hasLogo && <img key={save.submittedAt} src={`${logoUrl(slug)}?v=${save.submittedAt}`} alt={say("Current logo")} className="mb-3 max-h-20 max-w-full object-contain" />}
          <FileUpload label="Choose a logo" hint="PNG or JPG, up to 1 MB" isUploading={save.isPending} onFile={(file) => save.mutate(file)} />
        </div>
        <div>
          <p className="text-ink-soft">{say("Patients read about the clinic and book visits on this page.")}</p>
          <p dir="ltr" className="my-3 rounded-control bg-canvas px-3 py-2 text-sm break-all select-all">{page}</p>
          <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={copy}>Copy link</Button><a href={page} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center px-2 text-sm font-semibold text-brand hover:underline">{say("Open page")}</a></div>
        </div>
      </div>
    </Panel>
  );
}
