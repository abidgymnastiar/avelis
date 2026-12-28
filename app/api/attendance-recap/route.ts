import { connection } from "next/server";
import { requireRecapSession, recapErrorResponse } from "@/lib/attendance-recap/http";
import { createAttendance, getRecapData, RecapError } from "@/lib/attendance-recap/storage";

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

export async function POST(request: Request) {
  try {
    await requireRecapSession(request);
    const input = await request.json().catch(() => { throw new RecapError("Data absensi tidak valid."); });
    return Response.json(await createAttendance(input), { status: 201 });
  } catch (error) {
    return recapErrorResponse(error);
  }
}
