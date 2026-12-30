// One code base serves two websites. The product owner's website runs on its own port.
export const IS_OWNER_SITE = process.env.NEXT_PUBLIC_SITE === "owner";
export const HOME = IS_OWNER_SITE ? "/clinics" : "/dashboard";
