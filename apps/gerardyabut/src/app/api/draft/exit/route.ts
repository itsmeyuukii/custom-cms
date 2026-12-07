// Draft Mode off, from the preview bar's "Exit preview" (POST, since it
// changes what later requests see), back to the same page.
import { draftMode } from "next/headers";
import { NextResponse } from "next/server";
import { exitPath } from "@/lib/preview";

export async function POST(request: Request) {
  (await draftMode()).disable();
  return NextResponse.redirect(new URL(exitPath(request), request.url), 303);
}
