import { deletePeriod, periodErrorResponse, PeriodError, requirePeriodSession, updatePeriod } from "@/lib/attendance-period/storage";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePeriodSession(request);
    const { id } = await params;
    const input = await request.json().catch(() => { throw new PeriodError("Data periode tidak valid."); });
    await updatePeriod(id, input);
    return Response.json({ ok: true });
  } catch (error) {
    return periodErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePeriodSession(request);
    const { id } = await params;
    await deletePeriod(id);
    return Response.json({ ok: true });
  } catch (error) {
    return periodErrorResponse(error);
  }
}
