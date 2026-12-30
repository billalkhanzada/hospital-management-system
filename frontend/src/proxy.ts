import { NextResponse, type NextRequest } from "next/server";
import { IS_OWNER_SITE } from "@/lib/site";

const SHARED = ["login", "forgot-password", "reset-password", ""];
const OWNER_ONLY = ["clinics", "plans", "email", "account"];

// Each website shows only its own pages. The API checks every request again.
export const proxy = (request: NextRequest): NextResponse => {
  const page = request.nextUrl.pathname.split("/")[1] ?? "";
  const isHere = SHARED.includes(page) || OWNER_ONLY.includes(page) === IS_OWNER_SITE;
  return isHere ? NextResponse.next() : NextResponse.rewrite(new URL("/_missing", request.url));
};

// Files such as pictures and scripts are the same on both websites.
export const config = { matcher: ["/((?!_next|.*\\..*).*)"] };
