import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { extractDocumentText } from "@/lib/documentExtractor";
import { formatGeminiError } from "@/lib/gemini";

export async function POST(request: Request) {
  try {
    const { documentId } = (await request.json()) as { documentId?: string };
    if (!documentId) {
      return NextResponse.json(
        { error: "documentId is required." },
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

    const { data: doc, error: docError } = await supabase
      .from("case_documents")
      .select("id, case_id, file_name, storage_path, extracted_text, extraction_status")
      .eq("id", documentId)
      .single();

    if (docError || !doc) {
      return NextResponse.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }

    const { data: userProfile } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!userProfile || userProfile.role !== "lawyer") {
      return NextResponse.json(
        { error: "Forbidden. Only lawyers can extract documents." },
        { status: 403 }
      );
    }

    // Reuse already-extracted text if completed
    if (doc.extraction_status === "completed" && doc.extracted_text) {
      return NextResponse.json({
        extractedText: doc.extracted_text,
        status: "completed",
      });
    }

    const { data: fileBlob, error: downloadError } = await supabase.storage
      .from("case-documents")
      .download(doc.storage_path);

    if (downloadError || !fileBlob) {
      await supabase
        .from("case_documents")
        .update({
          extraction_status: "failed",
          extraction_error: downloadError?.message ?? "Download failed.",
        })
        .eq("id", doc.id);

      return NextResponse.json(
        { error: "Failed to download document from private storage." },
        { status: 500 }
      );
    }

    const buffer = Buffer.from(await fileBlob.arrayBuffer());
    const extractedText = await extractDocumentText(buffer, doc.file_name);

    await supabase
      .from("case_documents")
      .update({
        extracted_text: extractedText,
        extraction_status: "completed",
        extraction_error: null,
      })
      .eq("id", doc.id);

    return NextResponse.json({
      extractedText,
      status: "completed",
    });
  } catch (err) {
    const message = formatGeminiError(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
