import { NextResponse } from "next/server";
import { getAuthorizedLawyerCaseContext } from "@/lib/supabase/aiCaseContext";
import { formatGeminiError, getGeminiClient, getGeminiModel } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const { caseId, regenerate } = (await request.json()) as {
      caseId?: string;
      regenerate?: boolean;
    };

    if (!caseId) {
      return NextResponse.json({ error: "caseId is required." }, { status: 400 });
    }

    const { supabase, caseRow, fullContext } =
      await getAuthorizedLawyerCaseContext(caseId);

    if (!regenerate && caseRow.ai_analysis) {
      return NextResponse.json({ analysis: caseRow.ai_analysis });
    }

    const prompt = `You are Lore AI. Provide an initial AI Case Analysis for the assigned lawyer based ONLY on the case record below.
Do NOT generate fictional case law, statutes, legal citations, or court judgments. Explicitly note that legal authorities require independent verification.

Include:
- What appears to have happened
- The central dispute
- Important facts
- Available evidence
- Missing evidence
- Potential issues requiring legal research
- Questions requiring clarification
- Suggested next steps for the lawyer to consider

=== CASE RECORD ===
${fullContext}`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    });

    const analysis = response.text?.trim() || "Unable to generate analysis.";

    await supabase
      .from("cases")
      .update({
        ai_analysis: analysis,
        ai_analysis_updated_at: new Date().toISOString(),
      })
      .eq("id", caseId);

    return NextResponse.json({ analysis });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
