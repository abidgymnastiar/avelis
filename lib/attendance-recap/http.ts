import { auth } from "@/auth";
import { RecapError } from "./storage";

export async function requireRecapSession(request?: Request) {
  if (!(await auth())?.user) throw new RecapError("Silakan masuk terlebih dahulu.", 401);
  const origin = request?.headers.get("origin");
  if (request && origin && origin !== new URL(request.url).origin) {
    throw new RecapError("Asal permintaan tidak diizinkan.", 403);
  }
}

export function recapErrorResponse(error: unknown) {
  if (error instanceof RecapError) return Response.json({ message: error.message }, { status: error.status });
  console.error("Attendance recap failed:", error);
  return Response.json({ message: "Rekap absensi gagal diproses. Silakan coba lagi." }, { status: 500 });
}
