import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function getAuthorizedLawyerCaseContext(caseId: string) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Unauthorized. Please sign in.");
  }

  const { data: caseRow, error: caseError } = await supabase
    .from("cases")
    .select(
      `
      id,
      title,
      description,
      category,
      status,
      created_at,
      client_id,
      lawyer_id,
      ai_overview,
      ai_analysis,
      case_intake_answers ( question, answer, question_order ),
      case_documents ( id, file_name, file_type, file_size, storage_path, extracted_text, extraction_status ),
      case_messages ( sender_role, content, created_at )
    `
    )
    .eq("id", caseId)
    .single();

  if (caseError || !caseRow) {
    throw new Error("Case not found or you do not have access to it.");
  }

  const { data: userProfile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!userProfile || userProfile.role !== "lawyer") {
    throw new Error("Forbidden. Only lawyers can run AI analysis.");
  }

  const qaText = (caseRow.case_intake_answers ?? [])
    .sort((a, b) => a.question_order - b.question_order)
    .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
    .join("\n\n");

  const docsText = (caseRow.case_documents ?? [])
    .map((doc) => {
      const content =
        doc.extracted_text?.trim() ||
        `[Document not yet extracted - status: ${doc.extraction_status}]`;
      return `--- Document: ${doc.file_name} (${doc.file_type}) ---\n${content}`;
    })
    .join("\n\n");

  const messagesText = (caseRow.case_messages ?? [])
    .map((m) => `[${m.sender_role.toUpperCase()}]: ${m.content}`)
    .join("\n");

  const fullContext = `
CASE TITLE: ${caseRow.title}
CASE CATEGORY: ${caseRow.category}
CASE STATUS: ${caseRow.status}
SUBMITTED AT: ${caseRow.created_at}

ORIGINAL CLIENT DESCRIPTION:
${caseRow.description}

CLIENT INTAKE QUESTIONS & ANSWERS:
${qaText || "None provided."}

UPLOADED DOCUMENTS & EXTRACTED CONTENT:
${docsText || "No documents uploaded."}

CLIENT-LAWYER MESSAGES:
${messagesText || "No messages yet."}
`.trim();

  return { supabase, user, caseRow, fullContext };
}
