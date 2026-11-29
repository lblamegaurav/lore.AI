import { CaseStatus } from "@/components/StatusBadge";

export interface ClientCase {
  id: string;
  name: string;
  status: Extract<CaseStatus, "completed" | "ongoing">;
  updatedAt: string;
  summary: string;
}

export interface LawyerCase {
  id: string;
  clientName: string;
  title: string;
  status: CaseStatus;
  arrivedAt: string;
  practiceArea: string;
  resources: { id: string; title: string; type: string; size: string }[];
}

export const CLIENT_OLD_CASES: ClientCase[] = [
  {
    id: "c-101",
    name: "Mercer Residential Lease Dispute",
    status: "ongoing",
    updatedAt: "Updated 2 days ago",
    summary: "Security deposit withholding review and landlord correspondence.",
  },
  {
    id: "c-102",
    name: "Northstar Freelance IP Assignment",
    status: "completed",
    updatedAt: "Closed Oct 14",
    summary: "Contractual intellectual property transfer and final sign-off.",
  },
  {
    id: "c-103",
    name: "Vanguard Employment Severance Review",
    status: "ongoing",
    updatedAt: "Updated yesterday",
    summary: "Non-compete clause evaluation and severance negotiation.",
  },
];

export const CLIENT_DEFAULT_RESOURCES = [
  { id: "r-1", title: "Intake_Questionnaire.pdf", type: "PDF", size: "420 KB" },
  { id: "r-2", title: "State_Tenancy_Statute_2025.pdf", type: "Statute", size: "1.2 MB" },
  { id: "r-3", title: "Standard_NDA_Template.docx", type: "Template", size: "185 KB" },
];

export const LAWYER_NEW_CASES: LawyerCase[] = [
  {
    id: "l-201",
    clientName: "Elena Vance",
    title: "Commercial Sublease Breach & Mitigation",
    status: "new",
    arrivedAt: "Arrived 25 mins ago",
    practiceArea: "Real Estate",
    resources: [
      { id: "d-1", title: "Master_Commercial_Lease.pdf", type: "PDF", size: "2.4 MB" },
      { id: "d-2", title: "Sublease_Agreement_Signed.pdf", type: "PDF", size: "1.1 MB" },
      { id: "d-3", title: "Notice_of_Default_Oct.pdf", type: "Notice", size: "340 KB" },
    ],
  },
  {
    id: "l-202",
    clientName: "Marcus Thorne",
    title: "SaaS Enterprise SLA Indemnification",
    status: "new",
    arrivedAt: "Arrived 2 hours ago",
    practiceArea: "Corporate",
    resources: [
      { id: "d-4", title: "Enterprise_MSA_v3.pdf", type: "PDF", size: "1.8 MB" },
      { id: "d-5", title: "Incident_Postmortem_Log.txt", type: "Log", size: "95 KB" },
    ],
  },
];

export const LAWYER_ACTIVE_CASES: LawyerCase[] = [
  {
    id: "l-101",
    clientName: "Clara Lindqvist",
    title: "Mercer Residential Lease Dispute",
    status: "ongoing",
    arrivedAt: "Active • 3 days",
    practiceArea: "Housing Law",
    resources: [
      { id: "d-10", title: "Lease_Agreement_2024.pdf", type: "PDF", size: "1.4 MB" },
      { id: "d-11", title: "Move_Out_Inspection_Photos.zip", type: "Archive", size: "8.2 MB" },
      { id: "d-12", title: "Landlord_Email_Thread.pdf", type: "Email", size: "510 KB" },
    ],
  },
  {
    id: "l-102",
    clientName: "David Okafor",
    title: "Northstar Freelance IP Assignment",
    status: "completed",
    arrivedAt: "Closed Oct 14",
    practiceArea: "Intellectual Property",
    resources: [
      { id: "d-13", title: "Executed_IP_Assignment.pdf", type: "PDF", size: "890 KB" },
      { id: "d-14", title: "Deliverables_Schedule_A.docx", type: "DOCX", size: "210 KB" },
    ],
  },
  {
    id: "l-103",
    clientName: "Sophia Chen",
    title: "Vanguard Employment Severance Review",
    status: "ongoing",
    arrivedAt: "Active • 1 week",
    practiceArea: "Employment Law",
    resources: [
      { id: "d-15", title: "Severance_Offer_Draft.pdf", type: "PDF", size: "1.1 MB" },
      { id: "d-16", title: "Original_Offer_Letter.pdf", type: "PDF", size: "640 KB" },
      { id: "d-17", title: "Equity_Vesting_Schedule.xlsx", type: "Sheet", size: "310 KB" },
    ],
  },
];
