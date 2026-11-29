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

    if (!regenerate && caseRow.ai_overview) {
      return NextResponse.json({ overview: caseRow.ai_overview });
    }

    const prompt = `You are Lore AI. Generate a structured, professional working Case Overview for the assigned lawyer based ONLY on the case record below.
Do NOT invent facts. If information for a section is unavailable, write "Not provided" or "Not identified".

Include these exact 14 sections in clean Markdown:
1. Case Title
2. Case Category
3. Client Information
4. Brief Case Summary
5. Detailed Facts
6. Chronological Timeline
7. Main Issues
8. People and Parties Involved
9. Evidence and Uploaded Documents
10. Important Dates
11. Missing Information
12. Potential Inconsistencies
13. Suggested Questions for the Client
14. Points Requiring Further Lawyer Review

=== CASE RECORD ===
${fullContext}`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    });

    const overview = response.text?.trim() || "Unable to generate overview.";

    await supabase
      .from("cases")
      .update({
        ai_overview: overview,
        ai_overview_updated_at: new Date().toISOString(),
      })
      .eq("id", caseId);

    return NextResponse.json({ overview });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
