import { importErrorResponse, requireImportSession } from "@/lib/attendance-import/http";
import { parseImportFile, readImportForm } from "@/lib/attendance-import/parse-file";
import { getImportHistory, persistImport } from "@/lib/attendance-import/storage";

export async function GET() {
  try {
    await requireImportSession();
    return Response.json(await getImportHistory(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return importErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireImportSession(request);
    const { form, file, content } = await readImportForm(request);
    const parsed = parseImportFile(content);
    const record = await persistImport(form, file, content, parsed);
    return Response.json(record, { status: 201 });
  } catch (error) {
    return importErrorResponse(error);
  }
}
