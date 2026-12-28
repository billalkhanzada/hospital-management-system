import type { Option } from "./labels";

export const TIMEZONES: Option[] = ["UTC", ...Intl.supportedValuesOf("timeZone").filter((zone) => zone !== "UTC")].map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }));
export const CURRENCIES: Option[] = Intl.supportedValuesOf("currency").map((code) => ({ value: code, label: `${code}, ${new Intl.DisplayNames("en", { type: "currency" }).of(code) ?? code}` }));
export const SLOT_LENGTHS: Option[] = [10, 15, 20, 30, 45, 60].map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` }));
