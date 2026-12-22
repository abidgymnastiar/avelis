import { connection } from "next/server";
import { requireRecapSession, recapErrorResponse } from "@/lib/attendance-recap/http";
import { getRecapData } from "@/lib/attendance-recap/storage";

export async function GET(request: Request) {
  await connection();
  try {
    await requireRecapSession();
    const periodId = new URL(request.url).searchParams.get("periodId");
    return Response.json(await getRecapData(periodId), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return recapErrorResponse(error);
  }
}
