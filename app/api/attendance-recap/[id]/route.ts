import { requireRecapSession, recapErrorResponse } from "@/lib/attendance-recap/http";
import { changeAttendance, RecapError } from "@/lib/attendance-recap/storage";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRecapSession(request);
    const { id } = await params;
    const input = await request.json().catch(() => { throw new RecapError("Perubahan absensi tidak valid."); });
    return Response.json(await changeAttendance(id, input));
  } catch (error) {
    return recapErrorResponse(error);
  }
}
