import { CaseStatus } from "@/components/StatusBadge";

export interface CaseDocument {
  id: string;
  title: string;
  type: string;
  size: string;
  storagePath?: string;
  extractionStatus?: "pending" | "completed" | "failed";
  requestedDocType?: string | null;
}

export interface CaseQA {
  question: string;
  answer: string;
}

export interface DirectMessage {
  id: string;
  sender: "client" | "lawyer";
  text: string;
  timestamp: string;
}

export interface CaseAppointment {
  date: string;
  time: string;
  notes: string;
}

export interface LawyerProfile {
  id: string;
  name: string;
  specialty: string;
  fee: string;
  experience: string;
  bio: string;
  isDemo?: boolean;
  rating?: number;
  reviewCount?: number;
  casesHandled?: number;
  location?: string;
  education?: string;
}

export interface LoreCase {
  id: string;
  clientName: string;
  title: string;
  description: string;
  category: string;
  status: CaseStatus;
  createdAt: string;
  selectedLawyer?: LawyerProfile;
  answers: CaseQA[];
  documents: CaseDocument[];
  directMessages: DirectMessage[];
  appointment?: CaseAppointment;
  isNewArrival?: boolean;
  aiOverview?: string | null;
  aiAnalysis?: string | null;
}

const STORAGE_KEY = "lore_ai_shared_cases_v1";

export const LAWYER_DIRECTORY: Record<string, LawyerProfile[]> = {
  "Housing & Real Estate": [
    {
      id: "law-hr-1",
      name: "Evelyn Vance, Esq.",
      specialty: "Residential & Commercial Leases",
      fee: "$250 / hr",
      experience: "11 years",
      bio: "Former housing court mediator specializing in security deposit disputes, habitability claims, and commercial sublease negotiations.",
    },
    {
      id: "law-hr-2",
      name: "Julian Mercer, Esq.",
      specialty: "Property & Landlord-Tenant Law",
      fee: "$220 / hr",
      experience: "8 years",
      bio: "Represents tenants and property owners in lease terminations, eviction defense, and municipal code compliance.",
    },
    {
      id: "law-hr-3",
      name: "Nadia Al-Mansoor, Esq.",
      specialty: "Real Estate Litigation",
      fee: "$290 / hr",
      experience: "14 years",
      bio: "Handles complex commercial lease defaults, title disputes, and breach of covenant matters.",
    },
  ],
  "Employment Law": [
    {
      id: "law-em-1",
      name: "Marcus Sterling, Esq.",
      specialty: "Executive Severance & Non-Competes",
      fee: "$300 / hr",
      experience: "12 years",
      bio: "Advises employees on severance packages, restrictive covenants, equity vesting, and wrongful termination claims.",
    },
    {
      id: "law-em-2",
      name: "Priya Nair, Esq.",
      specialty: "Workplace Rights & Wage Claims",
      fee: "$240 / hr",
      experience: "9 years",
      bio: "Focuses on workplace discrimination, retaliation, and unpaid compensation disputes.",
    },
    {
      id: "law-em-3",
      name: "thomas_chen",
      specialty: "Labor & Employment Counsel",
      fee: "$265 / hr",
      experience: "10 years",
      bio: "Experienced in negotiating employment contracts, whistleblower protections, and HR compliance.",
    },
  ],
  "Intellectual Property": [
    {
      id: "law-ip-1",
      name: "Claire Beaumont, Esq.",
      specialty: "Copyright & IP Assignment",
      fee: "$280 / hr",
      experience: "10 years",
      bio: "Drafts and litigates IP assignment agreements, software licensing, and creative work ownership.",
    },
    {
      id: "law-ip-2",
      name: "Devon Brooks, Esq.",
      specialty: "Trademarks & Trade Secrets",
      fee: "$260 / hr",
      experience: "7 years",
      bio: "Protects brand assets, SaaS IP portfolios, and confidential business information.",
    },
    {
      id: "law-ip-3",
      name: "Hannah Park, Esq.",
      specialty: "Tech & Licensing Law",
      fee: "$310 / hr",
      experience: "13 years",
      bio: "Advises founders and freelancers on open-source compliance, work-for-hire, and patent strategy.",
    },
  ],
  "Corporate & Contracts": [
    {
      id: "law-co-1",
      name: "Arthur Pendelton, Esq.",
      specialty: "Commercial Contracts & SLAs",
      fee: "$295 / hr",
      experience: "15 years",
      bio: "Specializes in enterprise MSAs, indemnification clauses, and vendor breach-of-contract disputes.",
    },
    {
      id: "law-co-2",
      name: "Sofia Alvarez, Esq.",
      specialty: "Startup & Business Law",
      fee: "$245 / hr",
      experience: "8 years",
      bio: "Helps businesses resolve partnership disputes, breach of fiduciary duty, and commercial collections.",
    },
    {
      id: "law-co-3",
      name: "Liam O'Connor, Esq.",
      specialty: "Corporate Litigation",
      fee: "$275 / hr",
      experience: "11 years",
      bio: "Represents clients in contract enforcement, commercial arbitration, and settlement negotiations.",
    },
  ],
};

// Fix display name for Thomas Chen
LAWYER_DIRECTORY["Employment Law"][2].name = "Thomas Chen, Esq.";

export function detectCaseCategory(text: string): string {
  const lower = text.toLowerCase();
  if (
    lower.includes("lease") ||
    lower.includes("rent") ||
    lower.includes("landlord") ||
    lower.includes("tenant") ||
    lower.includes("deposit") ||
    lower.includes("evict") ||
    lower.includes("property")
  ) {
    return "Housing & Real Estate";
  }
  if (
    lower.includes("job") ||
    lower.includes("employ") ||
    lower.includes("severance") ||
    lower.includes("fired") ||
    lower.includes("wage") ||
    lower.includes("non-compete") ||
    lower.includes("workplace")
  ) {
    return "Employment Law";
  }
  if (
    lower.includes("ip") ||
    lower.includes("copyright") ||
    lower.includes("trademark") ||
    lower.includes("patent") ||
    lower.includes("freelance") ||
    lower.includes("software")
  ) {
    return "Intellectual Property";
  }
  return "Corporate & Contracts";
}

export function getLawyersForCategory(category: string): LawyerProfile[] {
  return LAWYER_DIRECTORY[category] ?? LAWYER_DIRECTORY["Corporate & Contracts"];
}

export function getFollowUpQuestions(category: string): string[] {
  switch (category) {
    case "Housing & Real Estate":
      return [
        "When did the lease or rental agreement begin, and is it currently active?",
        "Have you received or sent any written notices (e.g., notice to quit, repair requests)?" ,
        "What is the approximate dollar amount or deposit in dispute?",
      ];
    case "Employment Law":
      return [
        "Are you currently employed, or has your employment been terminated?",
        "Do you have a signed offer letter, severance agreement, or non-compete?",
        "What is your primary goal (e.g., severance negotiation, unpaid wages, or dispute resolution)?",
      ];
    case "Intellectual Property":
      return [
        "Was the work created under a written contract or work-for-hire agreement?",
        "Has the intellectual property been registered or published?",
        "What specific outcome are you seeking (e.g., assignment, licensing, or infringement defense)?",
      ];
    default:
      return [
        "Is there a written contract or agreement governing this dispute?",
        "When did the breach or issue first occur?",
        "What is the approximate financial value or remedy you are seeking?",
      ];
  }
}

export const INITIAL_SHARED_CASES: LoreCase[] = [
  {
    id: "c-101",
    clientName: "Clara Lindqvist",
    title: "Mercer Residential Lease Dispute",
    description:
      "Landlord is withholding $2,400 security deposit despite clean move-out inspection.",
    category: "Housing & Real Estate",
    status: "ongoing",
    createdAt: "Updated 2 days ago",
    isNewArrival: false,
    selectedLawyer: LAWYER_DIRECTORY["Housing & Real Estate"][0],
    answers: [
      {
        question: "When did the lease or rental agreement begin, and is it currently active?",
        answer: "Started Jan 2024, ended Sep 30, 2026.",
      },
      {
        question: "Have you received or sent any written notices?",
        answer: "Sent a formal demand email on Oct 5.",
      },
    ],
    documents: [
      { id: "d-10", title: "Lease_Agreement_2024.pdf", type: "PDF", size: "1.4 MB" },
      { id: "d-11", title: "Move_Out_Inspection_Photos.zip", type: "Archive", size: "8.2 MB" },
    ],
    directMessages: [
      {
        id: "m-1",
        sender: "lawyer",
        text: "I have reviewed your lease agreement. Let me know if you have the move-out receipt.",
        timestamp: "Yesterday, 4:15 PM",
      },
    ],
  },
  {
    id: "c-102",
    clientName: "David Okafor",
    title: "Northstar Freelance IP Assignment",
    description:
      "Need review of IP assignment clause for a completed software consulting engagement.",
    category: "Intellectual Property",
    status: "completed",
    createdAt: "Closed Oct 14",
    isNewArrival: false,
    selectedLawyer: LAWYER_DIRECTORY["Intellectual Property"][0],
    answers: [
      {
        question: "Was the work created under a written contract or work-for-hire agreement?",
        answer: "Yes, a standard consulting agreement.",
      },
    ],
    documents: [
      { id: "d-13", title: "Executed_IP_Assignment.pdf", type: "PDF", size: "890 KB" },
    ],
    directMessages: [],
  },
  {
    id: "c-103",
    clientName: "Sophia Chen",
    title: "Vanguard Employment Severance Review",
    description:
      "Evaluating a 12-week severance offer with a 12-month non-compete clause.",
    category: "Employment Law",
    status: "ongoing",
    createdAt: "Updated yesterday",
    isNewArrival: false,
    selectedLawyer: LAWYER_DIRECTORY["Employment Law"][0],
    answers: [
      {
        question: "Are you currently employed, or has your employment been terminated?",
        answer: "Terminated last Friday; 14 days to sign.",
      },
    ],
    documents: [
      { id: "d-15", title: "Severance_Offer_Draft.pdf", type: "PDF", size: "1.1 MB" },
    ],
    directMessages: [],
  },
];

export function loadCases(): LoreCase[] {
  if (typeof window === "undefined") return INITIAL_SHARED_CASES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SHARED_CASES));
      return INITIAL_SHARED_CASES;
    }
    return JSON.parse(raw) as LoreCase[];
  } catch {
    return INITIAL_SHARED_CASES;
  }
}

export function saveCases(cases: LoreCase[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function addSharedCase(newCase: LoreCase): LoreCase[] {
  const existing = loadCases();
  const updated = [newCase, ...existing];
  saveCases(updated);
  return updated;
}

export function updateSharedCase(
  caseId: string,
  updater: (c: LoreCase) => LoreCase
): LoreCase[] {
  const existing = loadCases();
  const updated = existing.map((c) => (c.id === caseId ? updater(c) : c));
  saveCases(updated);
  return updated;
}
