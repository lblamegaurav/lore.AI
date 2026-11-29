import { NextResponse } from "next/server";
import { formatGeminiError, generateGeminiText, getGeminiModel } from "@/lib/gemini";

export async function GET() {
  try {
    const reply = await generateGeminiText("Reply with OK only.", 15000);
    return NextResponse.json({
      ok: true,
      model: getGeminiModel(),
      reply,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        model: getGeminiModel(),
        error: formatGeminiError(err),
      },
      { status: 503 }
    );
  }
}
