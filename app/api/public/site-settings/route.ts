import { ok, handleError } from "@/lib/api/response";
import { getSiteSettings } from "@/lib/site-settings";

export async function GET() {
  try {
    return ok(await getSiteSettings());
  } catch (error) {
    return handleError(error);
  }
}
