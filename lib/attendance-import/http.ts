import { auth } from "@/auth";
import { ImportError } from "./parse-file";

export async function requireImportSession(request?: Request) {
  const session = await auth();
  if (!session?.user) throw new ImportError("Silakan masuk terlebih dahulu.", 401);
  const origin = request?.headers.get("origin");
  if (request && origin && origin !== new URL(request.url).origin) {
    throw new ImportError("Asal permintaan tidak diizinkan.", 403);
  }
}

export function importErrorResponse(error: unknown) {
  if (error instanceof ImportError) {
    return Response.json({ message: error.message }, { status: error.status });
  }
  console.error("Attendance import failed:", error);
  return Response.json({ message: "Data absensi gagal diproses. Silakan coba lagi." }, { status: 500 });
}
