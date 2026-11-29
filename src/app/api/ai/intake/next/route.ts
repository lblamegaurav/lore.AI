import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatGeminiError, generateGeminiText } from "@/lib/gemini";

export interface RecommendedDocument {
  name: string;
  reason: string;
  required: boolean;
  contains: string;
  alternativeAccepted: boolean;
}

export interface StructuredCaseSummary {
  caseTitle: string;
  legalCategory: string;
  shortSummary: string;
  importantFacts: string[];
  partiesInvolved: string[];
  importantDates: string[];
  missingInformation: string[];
  potentialLegalIssues: string[];
}

function extractJson(text: string): unknown {
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { description, qaHistory, lastQuestion, lastAnswer, action } =
      (await request.json()) as {
        description?: string;
        qaHistory?: { question: string; answer: string }[];
        lastQuestion?: string;
        lastAnswer?: string;
        action?: "validate_initial" | "next_question" | "summarize_and_recommend";
      };

    if (!description?.trim()) {
      return NextResponse.json(
        { error: "Case description is required." },
        { status: 400 }
      );
    }

    if (action === "validate_initial") {
      const prompt = `You are Lore AI, an intelligent legal intake assistant in India.
Evaluate the client's initial description: "${description.trim()}"

1. Is this a recognizable legal issue or dispute (even with typos like "drink nad drive")?
2. If it is meaningless, gibberish (e.g., "asdfgh"), or too vague to identify a legal issue (e.g., "publish", "hello", "help"), set "isLegalIssue": false and ask the user to clarify in "clarificationMessage".
3. If it IS a recognizable legal issue, set "isLegalIssue": true, identify "legalCategory" (e.g., "Criminal & Traffic Law", "Employment Law", "Housing & Real Estate", "Intellectual Property", "Debt & Recovery", "Corporate & Contracts", "Family Law", "Consumer & Civil"), and provide the first relevant clarifying question in "firstQuestion".

Return ONLY valid JSON:
{
  "isLegalIssue": boolean,
  "clarificationMessage": string | null,
  "legalCategory": string | null,
  "firstQuestion": string | null
}`;

      const raw = await generateGeminiText(prompt);
      const parsed = extractJson(raw) as {
        isLegalIssue?: boolean;
        clarificationMessage?: string | null;
        legalCategory?: string | null;
        firstQuestion?: string | null;
      };

      return NextResponse.json({
        isLegalIssue: Boolean(parsed.isLegalIssue),
        clarificationMessage: parsed.clarificationMessage || null,
        legalCategory: parsed.legalCategory || null,
        firstQuestion: parsed.firstQuestion || null,
      });
    }

    const qaText = (qaHistory ?? [])
      .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
      .join("\n\n");

    if (action === "next_question") {
      const prompt = `You are Lore AI, an intelligent legal intake assistant in India.
Evaluate the client's latest answer to the question:
Question: "${lastQuestion || ""}"
Client Answer: "${lastAnswer || ""}"

1. Is the answer meaningful in context? (Short answers like "yes", "no", "yesterday", "I don't remember" ARE valid. Gibberish like "asdfgh", "whatever", "hello", or completely unrelated text is NOT valid.)
2. If NOT valid, set "answerAccepted": false and provide a polite "clarificationMessage" rephrasing the question.
3. If valid, set "answerAccepted": true, and decide whether you have enough information ("done": true) or need ONE more dynamic follow-up question ("done": false, "question": "..."). Do not ask repetitive questions.

Return ONLY valid JSON:
{
  "answerAccepted": boolean,
  "clarificationMessage": string | null,
  "done": boolean,
  "question": string | null
}

Initial Case Description:
${description.trim()}

Previous Q&A:
${qaText || "None"}`;

      const raw = await generateGeminiText(prompt);
      const parsed = extractJson(raw) as {
        answerAccepted?: boolean;
        clarificationMessage?: string | null;
        done?: boolean;
        question?: string | null;
      };

      if (parsed.answerAccepted === false) {
        return NextResponse.json({
          answerAccepted: false,
          clarificationMessage:
            parsed.clarificationMessage ||
            "I didn't quite understand that. Could you please clarify your answer?",
          done: false,
        });
      }

      if (parsed.done || !parsed.question) {
        return NextResponse.json({ answerAccepted: true, done: true });
      }

      return NextResponse.json({
        answerAccepted: true,
        done: false,
        question: String(parsed.question),
      });
    }

    // action === "summarize_and_recommend"
    const prompt = `You are Lore AI, an intelligent legal intake assistant in India.
Analyze the client's description and Q&A.
1. Generate a structured case understanding (keep client facts separate from assumptions; mark missing info clearly).
2. Independently recommend 2 to 4 specific supporting documents tailored to THIS exact case (do NOT use a generic checklist; distinguish required vs optional).

Return ONLY valid JSON matching this exact schema:
{
  "summary": {
    "caseTitle": "string",
    "legalCategory": "string",
    "shortSummary": "string",
    "importantFacts": ["string"],
    "partiesInvolved": ["string"],
    "importantDates": ["string"],
    "missingInformation": ["string"],
    "potentialLegalIssues": ["string"]
  },
  "recommendedDocuments": [
    {
      "name": "string",
      "reason": "string",
      "required": true,
      "contains": "string",
      "alternativeAccepted": true
    }
  ]
}

Client Description:
${description.trim()}

Intake Q&A:
${qaText || "None"}`;

    const raw = await generateGeminiText(prompt);
    const parsed = extractJson(raw) as {
      summary?: Partial<StructuredCaseSummary>;
      recommendedDocuments?: Partial<RecommendedDocument>[];
    };

    if (!parsed.summary || !Array.isArray(parsed.recommendedDocuments)) {
      throw new Error("Invalid structured response from Gemini.");
    }

    const summary: StructuredCaseSummary = {
      caseTitle: String(parsed.summary.caseTitle || "Legal Matter"),
      legalCategory: String(parsed.summary.legalCategory || "General Civil"),
      shortSummary: String(parsed.summary.shortSummary || description.trim()),
      importantFacts: Array.isArray(parsed.summary.importantFacts)
        ? parsed.summary.importantFacts.map(String)
        : [],
      partiesInvolved: Array.isArray(parsed.summary.partiesInvolved)
        ? parsed.summary.partiesInvolved.map(String)
        : [],
      importantDates: Array.isArray(parsed.summary.importantDates)
        ? parsed.summary.importantDates.map(String)
        : [],
      missingInformation: Array.isArray(parsed.summary.missingInformation)
        ? parsed.summary.missingInformation.map(String)
        : [],
      potentialLegalIssues: Array.isArray(parsed.summary.potentialLegalIssues)
        ? parsed.summary.potentialLegalIssues.map(String)
        : [],
    };

    const recommendedDocuments: RecommendedDocument[] =
      parsed.recommendedDocuments.slice(0, 4).map((d) => ({
        name: String(d.name || "Supporting Document"),
        reason: String(d.reason || "Helps the lawyer review your case."),
        required: Boolean(d.required),
        contains: String(d.contains || "Relevant details"),
        alternativeAccepted: Boolean(d.alternativeAccepted ?? true),
      }));

    return NextResponse.json({ summary, recommendedDocuments });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
