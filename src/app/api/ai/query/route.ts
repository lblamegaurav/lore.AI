import { NextResponse } from "next/server";
import { getAuthorizedLawyerCaseContext } from "@/lib/supabase/aiCaseContext";
import { formatGeminiError, getGeminiClient, getGeminiModel } from "@/lib/gemini";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const caseId = searchParams.get("caseId");
    if (!caseId) {
      return NextResponse.json({ error: "caseId is required." }, { status: 400 });
    }

    const { supabase } = await getAuthorizedLawyerCaseContext(caseId);
    const { data, error } = await supabase
      .from("ai_query_messages")
      .select("id, role, content, created_at")
      .eq("case_id", caseId)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ messages: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { caseId, question, focusedDocumentName } = (await request.json()) as {
      caseId?: string;
      question?: string;
      focusedDocumentName?: string;
    };

    if (!caseId || !question?.trim()) {
      return NextResponse.json(
        { error: "caseId and question are required." },
        { status: 400 }
      );
    }

    const { supabase, user, fullContext } =
      await getAuthorizedLawyerCaseContext(caseId);

    const { data: history } = await supabase
      .from("ai_query_messages")
      .select("role, content")
      .eq("case_id", caseId)
      .order("created_at", { ascending: true })
      .limit(12);

    const historyText = (history ?? [])
      .map((m) => `${m.role === "user" ? "Lawyer" : "Assistant"}: ${m.content}`)
      .join("\n\n");

    const focusNote = focusedDocumentName
      ? `\nThe lawyer is currently focusing on the document: "${focusedDocumentName}". Prioritize citing or analyzing that document if relevant.`
      : "";

    const prompt = `You are Lore AI, a private legal intelligence assistant for the assigned attorney.

STRICT RULES:
1. Answer ONLY using the provided case information, intake Q&A, extracted document text, and messages.
2. Do NOT invent facts, dates, documents, evidence, or fictional case law/statutes.
3. Clearly distinguish client-supplied facts from your AI interpretation.
4. If information is missing, explicitly state that it is missing.
5. If documents contradict the client's answers, point out the discrepancy.
6. Cite the document filename (and page if available) when referencing uploaded documents.${focusNote}

=== CASE RECORD ===
${fullContext}

=== PREVIOUS CONVERSATION ===
${historyText || "None"}

=== LAWYER QUESTION ===
${question.trim()}`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    });

    const answer = response.text?.trim() || "No response generated.";

    await supabase.from("ai_query_messages").insert([
      { case_id: caseId, lawyer_id: user.id, role: "user", content: question.trim() },
      { case_id: caseId, lawyer_id: user.id, role: "assistant", content: answer },
    ]);

    return NextResponse.json({ answer });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
