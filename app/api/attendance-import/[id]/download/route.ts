import { prisma } from "@/lib/prisma";
import { importErrorResponse, requireImportSession } from "@/lib/attendance-import/http";
import { ImportError } from "@/lib/attendance-import/parse-file";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireImportSession();
    const { id } = await params;
    const record = await prisma.attendanceImport.findUnique({ where: { id }, select: { fileName: true, fileContent: true } });
    if (!record) throw new ImportError("File impor tidak ditemukan.", 404);
    return new Response(new Uint8Array(record.fileContent), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(record.fileName).replace(/['()]/g, (value) => `%${value.charCodeAt(0).toString(16)}`)}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return importErrorResponse(error);
  }
}
