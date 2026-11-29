import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { extractDocumentText } from "@/lib/documentExtractor";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const caseId = formData.get("caseId") as string | null;
    const requestedDocType =
      (formData.get("requestedDocType") as string | null) || "Supporting Document";

    if (!file || !caseId) {
      return NextResponse.json(
        { error: "file and caseId are required." },
        { status: 400 }
      );
    }

    const { data: caseRow } = await supabase
      .from("cases")
      .select("id, client_id")
      .eq("id", caseId)
      .eq("client_id", user.id)
      .single();

    if (!caseRow) {
      return NextResponse.json(
        { error: "Case not found or access denied." },
        { status: 403 }
      );
    }

    const storagePath = `${caseId}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from("case-documents")
      .upload(storagePath, file);

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let extractedText: string | null = null;
    let extractionStatus: "completed" | "failed" = "completed";
    let extractionError: string | null = null;

    try {
      extractedText = await extractDocumentText(buffer, file.name);
    } catch (err) {
      extractionStatus = "failed";
      extractionError =
        err instanceof Error ? err.message : "Extraction not supported.";
    }

    const fileType = file.name.split(".").pop()?.toUpperCase() || "FILE";
    const fileSize = `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const { data: docRow, error: insertError } = await supabase
      .from("case_documents")
      .insert({
        case_id: caseId,
        uploaded_by: user.id,
        file_name: file.name,
        file_type: fileType,
        file_size: fileSize,
        storage_path: storagePath,
        requested_doc_type: requestedDocType,
        extracted_text: extractedText,
        extraction_status: extractionStatus,
        extraction_error: extractionError,
      })
      .select("id, file_name, file_type, file_size, storage_path, extraction_status")
      .single();

    if (insertError || !docRow) {
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to save document metadata." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      document: {
        id: docRow.id,
        title: docRow.file_name,
        type: docRow.file_type,
        size: docRow.file_size,
        storagePath: docRow.storage_path,
        extractionStatus: docRow.extraction_status,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 }
    );
  }
}
