import mammoth from "mammoth";
import { getGeminiClient, getGeminiModel } from "@/lib/gemini";

export async function extractDocumentText(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "txt" || ext === "md" || ext === "csv") {
    return buffer.toString("utf-8").trim();
  }

  if (ext === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  if (ext === "pdf") {
    // Use pdf-parse for server-side PDF text extraction
    const pdfParseModule = await import("pdf-parse");
    const pdfParse =
      (pdfParseModule as unknown as { default?: (b: Buffer) => Promise<{ text: string; numpages?: number }> }).default ??
      (pdfParseModule as unknown as (b: Buffer) => Promise<{ text: string; numpages?: number }>);
    const data = await pdfParse(buffer);
    const header = data.numpages ? `[PDF Document - ${data.numpages} page(s)]\n` : "";
    return `${header}${data.text.trim()}`;
  }

  if (ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp") {
    const mimeType =
      ext === "png"
        ? "image/png"
        : ext === "webp"
        ? "image/webp"
        : "image/jpeg";

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          inlineData: {
            mimeType,
            data: buffer.toString("base64"),
          },
        },
        "Extract all visible text and summarize key visual details from this legal document image. Do not invent any text that is not visible.",
      ],
    });
    return response.text?.trim() || "[No text extracted from image]";
  }

  throw new Error(
    `Unsupported file format (.${ext}). Supported formats: PDF, DOCX, TXT, JPG, PNG.`
  );
}
