import { calendarStatus } from "../../../lib/academic";
export async function GET() {
  return Response.json(
    { state: await calendarStatus() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
