import { importErrorResponse, requireImportSession } from "@/lib/attendance-import/http";
import { parseImportFile, readImportForm } from "@/lib/attendance-import/parse-file";
import { reviewImport } from "@/lib/attendance-import/storage";

export async function POST(request: Request) {
  try {
    await requireImportSession(request);
    const { content } = await readImportForm(request);
    return Response.json(await reviewImport(parseImportFile(content)));
  } catch (error) {
    return importErrorResponse(error);
  }
}
