import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatGeminiError, generateGeminiText } from "@/lib/gemini";

export async function GET(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");

    const { data: conversations, error: convError } = await supabase
      .from("client_ai_conversations")
      .select("id, title, case_id, updated_at")
      .eq("client_id", user.id)
      .order("updated_at", { ascending: false });

    if (convError) {
      return NextResponse.json({ error: convError.message }, { status: 500 });
    }

    let messages: { id: string; role: string; content: string; created_at: string }[] = [];
    if (conversationId) {
      const { data: msgRows } = await supabase
        .from("client_ai_messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", conversationId)
        .eq("client_id", user.id)
        .order("created_at", { ascending: true });
      messages = msgRows ?? [];
    }

    return NextResponse.json({
      conversations: conversations ?? [],
      messages,
    });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { conversationId, message, caseId, documentId } =
      (await request.json()) as {
        conversationId?: string;
        message?: string;
        caseId?: string;
        documentId?: string;
      };

    if (!message?.trim()) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "client") {
      return NextResponse.json(
        { error: "Forbidden. Client access only." },
        { status: 403 }
      );
    }

    let activeConvId = conversationId;
    if (!activeConvId) {
      const title =
        message.trim().length > 42
          ? `${message.trim().slice(0, 42)}...`
          : message.trim();

      const { data: newConv, error: createErr } = await supabase
        .from("client_ai_conversations")
        .insert({
          client_id: user.id,
          case_id: caseId || null,
          title,
        })
        .select("id")
        .single();

      if (createErr || !newConv) {
        return NextResponse.json(
          { error: createErr?.message ?? "Failed to create conversation." },
          { status: 500 }
        );
      }
      activeConvId = newConv.id;
    }

    // Optional Case Context (strictly client-owned, never lawyer-only fields)
    let caseContext = "";
    if (caseId) {
      const { data: caseRow } = await supabase
        .from("cases")
        .select(
          `
          id,
          title,
          description,
          category,
          status,
          client_id,
          case_intake_answers ( question, answer, question_order )
        `
        )
        .eq("id", caseId)
        .eq("client_id", user.id)
        .single();

      if (!caseRow) {
        return NextResponse.json(
          { error: "Case not found or access denied." },
          { status: 403 }
        );
      }

      const qa = (caseRow.case_intake_answers ?? [])
        .sort((a, b) => a.question_order - b.question_order)
        .map((q, i) => `Q${i + 1}: ${q.question}\nA${i + 1}: ${q.answer}`)
        .join("\n\n");

      caseContext = `\n=== CLIENT CASE CONTEXT ===\nTitle: ${caseRow.title}\nCategory: ${caseRow.category}\nStatus: ${caseRow.status}\nDescription: ${caseRow.description}\nIntake Q&A:\n${qa || "None"}`;
    }

    // Optional Document Context (strictly client-owned)
    let docContext = "";
    if (documentId) {
      const { data: docRow } = await supabase
        .from("case_documents")
        .select("id, file_name, extracted_text, case_id")
        .eq("id", documentId)
        .single();

      if (docRow) {
        const { data: ownerCheck } = await supabase
          .from("cases")
          .select("id")
          .eq("id", docRow.case_id)
          .eq("client_id", user.id)
          .single();

        if (!ownerCheck) {
          return NextResponse.json(
            { error: "Document access denied." },
            { status: 403 }
          );
        }

        docContext = `\n=== SELECTED DOCUMENT (${docRow.file_name}) ===\n${
          docRow.extracted_text || "[Document text not yet extracted]"
        }`;
      }
    }

    const { data: history } = await supabase
      .from("client_ai_messages")
      .select("role, content")
      .eq("conversation_id", activeConvId)
      .eq("client_id", user.id)
      .order("created_at", { ascending: true })
      .limit(10);

    const historyText = (history ?? [])
      .map((m) => `${m.role === "user" ? "Client" : "Lore AI"}: ${m.content}`)
      .join("\n\n");

    const prompt = `You are Lore AI, a helpful legal information assistant for clients in India.

RULES:
1. Explain legal concepts in clear, simple language without unnecessary jargon.
2. Prioritize Indian law when jurisdiction is relevant. If jurisdiction is unclear, ask the user.
3. You are an informational assistant, NOT a lawyer. Do not guarantee outcomes or invent statutes, judgments, or citations.
4. Distinguish facts supplied by the client from general legal information.
5. Recommend consulting their assigned lawyer for case-specific legal decisions.
${caseContext}${docContext}

=== CONVERSATION HISTORY ===
${historyText || "None"}

=== CLIENT QUESTION ===
${message.trim()}`;

    const answer = await generateGeminiText(prompt);

    await supabase.from("client_ai_messages").insert([
      {
        conversation_id: activeConvId,
        client_id: user.id,
        role: "user",
        content: message.trim(),
      },
      {
        conversation_id: activeConvId,
        client_id: user.id,
        role: "assistant",
        content: answer,
      },
    ]);

    await supabase
      .from("client_ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", activeConvId);

    return NextResponse.json({
      conversationId: activeConvId,
      answer,
    });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
