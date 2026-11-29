import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  CaseAppointment,
  CaseDocument,
  CaseQA,
  DirectMessage,
  LawyerProfile,
  LoreCase,
  addSharedCase,
  loadCases,
  updateSharedCase,
} from "@/lib/caseStore";

/**
 * Fetches registered lawyer accounts from Supabase `public.users`.
 */
export async function fetchRegisteredLawyers(): Promise<LawyerProfile[]> {
  if (!isSupabaseConfigured()) return [];

  const supabase = createClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, full_name, email")
    .eq("role", "lawyer")
    .order("created_at", { ascending: false });

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to load registered lawyers.");
  }

  return data.map((row) => ({
    id: row.id,
    name: row.full_name || row.email,
    specialty: "Registered Attorney",
    fee: "Fee on consultation",
    experience: "Verified Account",
    bio: `Registered Lore AI attorney (${row.email}).`,
    isDemo: false,
  }));
}

/**
 * Generates a temporary signed URL for a private case document.
 */
export async function getDocumentSignedUrl(
  storagePath: string
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from("case-documents")
    .createSignedUrl(storagePath, 60);
  if (error || !data) return null;
  return data.signedUrl;
}

/**
 * Fetches cases from Supabase if configured & authenticated,
 * otherwise falls back to local demo persistence.
 */
export async function fetchSharedCases(): Promise<LoreCase[]> {
  if (!isSupabaseConfigured()) {
    return loadCases();
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return loadCases();
    }

    const { data: rows, error } = await supabase
      .from("cases")
      .select(
        `
        id,
        client_id,
        lawyer_id,
        title,
        description,
        category,
        status,
        created_at,
        ai_overview,
        ai_analysis,
        case_intake_answers ( question, answer, question_order ),
        case_documents ( id, file_name, file_type, file_size, storage_path, extraction_status, requested_doc_type ),
        case_messages ( id, sender_role, content, created_at ),
        appointments ( scheduled_date, scheduled_time, notes )
      `
      )
      .order("created_at", { ascending: false });

    if (error || !rows) {
      return loadCases();
    }

    return rows.map((row) => ({
      id: row.id,
      clientName: "Client",
      title: row.title,
      description: row.description,
      category: row.category,
      status: row.status as LoreCase["status"],
      createdAt: new Date(row.created_at).toLocaleDateString(),
      isNewArrival: row.status === "new",
      answers: (row.case_intake_answers ?? []).map((a) => ({
        question: a.question,
        answer: a.answer,
      })),
      documents: (row.case_documents ?? []).map((d) => ({
        id: d.id,
        title: d.file_name,
        type: d.file_type,
        size: d.file_size,
        storagePath: d.storage_path,
        extractionStatus: d.extraction_status as CaseDocument["extractionStatus"],
        requestedDocType: d.requested_doc_type ?? null,
      })),
      aiOverview: row.ai_overview ?? null,
      aiAnalysis: row.ai_analysis ?? null,
      directMessages: (row.case_messages ?? []).map((m) => ({
        id: m.id,
        sender: m.sender_role as "client" | "lawyer",
        text: m.content,
        timestamp: new Date(m.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      })),
      appointment: row.appointments?.[0]
        ? {
            date: row.appointments[0].scheduled_date,
            time: row.appointments[0].scheduled_time,
            notes: row.appointments[0].notes,
          }
        : undefined,
    }));
  } catch {
    return loadCases();
  }
}

/**
 * Saves a newly submitted case to Supabase (if configured & authenticated)
 * and/or local demo storage.
 */
export async function submitCaseRecord(
  newCase: LoreCase,
  rawFiles?: File[]
): Promise<LoreCase[]> {
  if (!isSupabaseConfigured()) {
    return addSharedCase(newCase);
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return addSharedCase(newCase);
    }

    const isDemoLawyer = Boolean(newCase.selectedLawyer?.isDemo);

    const { data: insertedCase, error: caseError } = await supabase
      .from("cases")
      .insert({
        client_id: user.id,
        lawyer_id: isDemoLawyer ? null : (newCase.selectedLawyer?.id ?? null),
        demo_lawyer_name: isDemoLawyer ? newCase.selectedLawyer?.name : null,
        demo_lawyer_meta: isDemoLawyer
          ? {
              specialty: newCase.selectedLawyer?.specialty,
              fee: newCase.selectedLawyer?.fee,
            }
          : null,
        title: newCase.title,
        description: newCase.description,
        category: newCase.category,
        status: "new",
      })
      .select("id")
      .single();

    if (caseError || !insertedCase) {
      throw new Error(caseError?.message ?? "Failed to save case to Supabase.");
    }

    const caseId = insertedCase.id;

    if (newCase.answers.length > 0) {
      await supabase.from("case_intake_answers").insert(
        newCase.answers.map((qa: CaseQA, idx: number) => ({
          case_id: caseId,
          question: qa.question,
          answer: qa.answer,
          question_order: idx,
        }))
      );
    }

    if (rawFiles && rawFiles.length > 0) {
      for (const file of rawFiles) {
        const storagePath = `${caseId}/${Date.now()}_${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from("case-documents")
          .upload(storagePath, file);

        if (!uploadError) {
          await supabase.from("case_documents").insert({
            case_id: caseId,
            uploaded_by: user.id,
            file_name: file.name,
            file_type: file.name.split(".").pop()?.toUpperCase() || "FILE",
            file_size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
            storage_path: storagePath,
          });
        }
      }
    } else if (newCase.documents.length > 0) {
      await supabase.from("case_documents").insert(
        newCase.documents.map((doc: CaseDocument) => ({
          case_id: caseId,
          uploaded_by: user.id,
          file_name: doc.title,
          file_type: doc.type,
          file_size: doc.size,
          storage_path: `${caseId}/${doc.id}_${doc.title}`,
        }))
      );
    }

    return await fetchSharedCases();
  } catch {
    return addSharedCase(newCase);
  }
}

/**
 * Sends a direct message in `case_messages` (or local demo store).
 */
export async function sendCaseMessage(
  caseId: string,
  senderRole: "client" | "lawyer",
  content: string
): Promise<DirectMessage | null> {
  if (!isSupabaseConfigured()) {
    const msg: DirectMessage = {
      id: `dm-${Date.now()}`,
      sender: senderRole,
      text: content,
      timestamp: "Just now",
    };
    updateSharedCase(caseId, (c) => ({
      ...c,
      directMessages: [...c.directMessages, msg],
    }));
    return msg;
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const msg: DirectMessage = {
        id: `dm-${Date.now()}`,
        sender: senderRole,
        text: content,
        timestamp: "Just now",
      };
      updateSharedCase(caseId, (c) => ({
        ...c,
        directMessages: [...c.directMessages, msg],
      }));
      return msg;
    }

    const { data, error } = await supabase
      .from("case_messages")
      .insert({
        case_id: caseId,
        sender_id: user.id,
        sender_role: senderRole,
        content,
      })
      .select("id, sender_role, content, created_at")
      .single();

    if (error || !data) return null;

    return {
      id: data.id,
      sender: data.sender_role as "client" | "lawyer",
      text: data.content,
      timestamp: "Just now",
    };
  } catch {
    return null;
  }
}

/**
 * Saves an appointment in `appointments` (or local demo store).
 */
export async function saveCaseAppointment(
  caseId: string,
  appointment: CaseAppointment
): Promise<void> {
  if (!isSupabaseConfigured()) {
    updateSharedCase(caseId, (c) => ({ ...c, appointment }));
    return;
  }

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      updateSharedCase(caseId, (c) => ({ ...c, appointment }));
      return;
    }

    const { data: caseRow } = await supabase
      .from("cases")
      .select("client_id, lawyer_id")
      .eq("id", caseId)
      .single();

    if (!caseRow) return;

    await supabase.from("appointments").insert({
      case_id: caseId,
      client_id: caseRow.client_id,
      lawyer_id: user.id,
      scheduled_date: appointment.date,
      scheduled_time: appointment.time,
      notes: appointment.notes,
    });
  } catch {
    updateSharedCase(caseId, (c) => ({ ...c, appointment }));
  }
}
