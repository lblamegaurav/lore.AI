import { LawyerProfile } from "@/lib/caseStore";

const DEMO_NAMES_BY_CATEGORY: Record<
  string,
  { name: string; spec: string; fee: number; exp: string; cases: number; loc: string; edu: string }[]
> = {
  "Criminal & Traffic Law": [
    { name: "Adv. Vikramaditya Rao", spec: "Criminal & Traffic Law", fee: 12000, exp: "11 years (Sample)", cases: 140, loc: "Delhi", edu: "LL.B., Faculty of Law, DU (Sample)" },
    { name: "Adv. Meera Deshmukh", spec: "Motor Vehicle & Challan Defence", fee: 8000, exp: "7 years (Sample)", cases: 95, loc: "Mumbai", edu: "B.A. LL.B., GLC Mumbai (Sample)" },
    { name: "Adv. Arjun Singhania", spec: "Criminal Litigation & Bail", fee: 15000, exp: "14 years (Sample)", cases: 210, loc: "Chandigarh", edu: "LL.M., Panjab University (Sample)" },
    { name: "Adv. Kavita Nair", spec: "Traffic Offences & DUI Defence", fee: 10000, exp: "9 years (Sample)", cases: 115, loc: "Bengaluru", edu: "B.A. LL.B., NLSIU (Sample)" },
    { name: "Adv. Rajeshwar Kulkarni", spec: "Criminal & Magistrate Courts", fee: 7500, exp: "6 years (Sample)", cases: 78, loc: "Pune", edu: "LL.B., ILS Pune (Sample)" },
    { name: "Adv. Farhan Siddiqui", spec: "Motor Accident & Criminal Law", fee: 11000, exp: "10 years (Sample)", cases: 132, loc: "Lucknow", edu: "LL.B., Lucknow University (Sample)" },
    { name: "Adv. Ananya Chatterjee", spec: "Criminal Defence & Appeals", fee: 18000, exp: "15 years (Sample)", cases: 245, loc: "Kolkata", edu: "LL.M., NUJS Kolkata (Sample)" },
    { name: "Adv.Harpreet Gill", spec: "Traffic & Highway Offences", fee: 6500, exp: "5 years (Sample)", cases: 64, loc: "Jaipur", edu: "B.B.A. LL.B., NLU Jodhpur (Sample)" },
    { name: "Adv. Siddharth Menon", spec: "Criminal & Quashing Petitions", fee: 20000, exp: "16 years (Sample)", cases: 260, loc: "Kochi", edu: "LL.M., Cochin University (Sample)" },
  ],
  "Employment Law": [
    { name: "Adv. Nandini Iyer", spec: "Employment & Labour Law", fee: 10000, exp: "10 years (Sample)", cases: 120, loc: "Bengaluru", edu: "B.A. LL.B., NLSIU (Sample)" },
    { name: "Adv. Rohit Malhotra", spec: "Salary & Severance Disputes", fee: 8500, exp: "8 years (Sample)", cases: 88, loc: "Gurugram", edu: "LL.B., DU (Sample)" },
    { name: "Adv. Sneha Kapoor", spec: "Workplace Rights & POSH", fee: 12000, exp: "11 years (Sample)", cases: 134, loc: "Mumbai", edu: "LL.M., MNLU Mumbai (Sample)" },
    { name: "Adv. Karthik Subramanian", spec: "Industrial & Labour Disputes", fee: 7000, exp: "6 years (Sample)", cases: 72, loc: "Chennai", edu: "B.L., TNDALU (Sample)" },
    { name: "Adv. Pooja Verma", spec: "Executive Contracts & Non-Competes", fee: 15000, exp: "13 years (Sample)", cases: 165, loc: "New Delhi", edu: "LL.M., ILI Delhi (Sample)" },
    { name: "Adv. Amitabh Joshi", spec: "Wrongful Termination", fee: 9500, exp: "9 years (Sample)", cases: 102, loc: "Pune", edu: "LL.B., Symbiosis (Sample)" },
    { name: "Adv. Deepika Reddy", spec: "IT & Corporate Employment", fee: 11000, exp: "10 years (Sample)", cases: 118, loc: "Hyderabad", edu: "B.A. LL.B., NALSAR (Sample)" },
    { name: "Adv. Vivek Tiwari", spec: "Wage & Gratuity Claims", fee: 6000, exp: "5 years (Sample)", cases: 55, loc: "Noida", edu: "LL.B., Amity (Sample)" },
    { name: "Adv. Shalini Bose", spec: "Labour Court Litigation", fee: 14000, exp: "12 years (Sample)", cases: 150, loc: "Kolkata", edu: "LL.B., Calcutta University (Sample)" },
  ],
  "Housing & Real Estate": [
    { name: "Adv. Raghavendra Shenoy", spec: "Property & Land Disputes", fee: 15000, exp: "14 years (Sample)", cases: 190, loc: "Bengaluru", edu: "LL.B., BMSCL (Sample)" },
    { name: "Adv. Sunita Deshpande", spec: "RERA & Builder Disputes", fee: 12000, exp: "11 years (Sample)", cases: 145, loc: "Pune", edu: "LL.M., Pune University (Sample)" },
    { name: "Adv. Pranav Khanna", spec: "Tenancy & Lease Litigation", fee: 8000, exp: "7 years (Sample)", cases: 92, loc: "New Delhi", edu: "LL.B., DU (Sample)" },
    { name: "Adv. Ayesha Khan", spec: "Title Verification & Deeds", fee: 10000, exp: "9 years (Sample)", cases: 110, loc: "Mumbai", edu: "LL.B., GLC Mumbai (Sample)" },
    { name: "Adv. Manoj Saxena", spec: "Civil & Property Partition", fee: 18000, exp: "16 years (Sample)", cases: 230, loc: "Lucknow", edu: "LL.B., LU (Sample)" },
    { name: "Adv. Divya Krishnan", spec: "Real Estate & Society Law", fee: 9000, exp: "8 years (Sample)", cases: 84, loc: "Chennai", edu: "B.A. LL.B., SOEL (Sample)" },
    { name: "Adv. Gaurav Bansal", spec: "Commercial Lease Disputes", fee: 14000, exp: "12 years (Sample)", cases: 156, loc: "Gurugram", edu: "LL.B., Kurukshetra Univ (Sample)" },
    { name: "Adv. Neha Patwardhan", spec: "Land Acquisition & Revenue", fee: 11000, exp: "10 years (Sample)", cases: 121, loc: "Nagpur", edu: "LL.M., RTMNU (Sample)" },
    { name: "Adv. Tarun Chatterjee", spec: "Eviction & Rent Control", fee: 7500, exp: "6 years (Sample)", cases: 70, loc: "Kolkata", edu: "LL.B., Hazra Law (Sample)" },
  ],
};

const DEFAULT_DEMO_LIST = [
  { name: "Adv. Aditya Narayanan", spec: "Civil & Contract Litigation", fee: 12000, exp: "11 years (Sample)", cases: 138, loc: "New Delhi", edu: "B.A. LL.B., NLU Delhi (Sample)" },
  { name: "Adv. Ritu Sharma", spec: "Commercial & Recovery Suits", fee: 9000, exp: "8 years (Sample)", cases: 96, loc: "Mumbai", edu: "LL.B., GLC Mumbai (Sample)" },
  { name: "Adv. Sameer Qureshi", spec: "Contract Breach & Arbitration", fee: 15000, exp: "13 years (Sample)", cases: 175, loc: "Bengaluru", edu: "LL.M., NLSIU (Sample)" },
  { name: "Adv. Priya Menon", spec: "Consumer & Civil Disputes", fee: 7000, exp: "6 years (Sample)", cases: 74, loc: "Chennai", edu: "B.A. LL.B., TNDALU (Sample)" },
  { name: "Adv. Harshvardhan Jain", spec: "Corporate & MSME Disputes", fee: 18000, exp: "15 years (Sample)", cases: 210, loc: "Ahmedabad", edu: "LL.M., GNLU (Sample)" },
  { name: "Adv. Kritika Sen", spec: "Cheque Bounce & Debt Recovery", fee: 8500, exp: "7 years (Sample)", cases: 89, loc: "Kolkata", edu: "LL.B., Calcutta Univ (Sample)" },
  { name: "Adv. Nikhil Deshmukh", spec: "Mediation & Settlement", fee: 10000, exp: "9 years (Sample)", cases: 112, loc: "Pune", edu: "LL.B., ILS Pune (Sample)" },
  { name: "Adv. Swati Bhardwaj", spec: "Civil & Injunction Matters", fee: 11000, exp: "10 years (Sample)", cases: 126, loc: "Chandigarh", edu: "LL.B., PU (Sample)" },
  { name: "Adv.Varun Krishnan", spec: "Commercial Contracts", fee: 14000, exp: "12 years (Sample)", cases: 154, loc: "Hyderabad", edu: "B.A. LL.B., NALSAR (Sample)" },
];

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function buildMarketplaceLawyers(
  category: string,
  realLawyers: LawyerProfile[]
): LawyerProfile[] {
  const realTagged = realLawyers.map((l) => ({
    ...l,
    isDemo: false,
  }));

  const normalized = category.toLowerCase();
  let pool = DEFAULT_DEMO_LIST;
  if (normalized.includes("criminal") || normalized.includes("traffic") || normalized.includes("assault")) {
    pool = DEMO_NAMES_BY_CATEGORY["Criminal & Traffic Law"];
  } else if (normalized.includes("employ") || normalized.includes("labour") || normalized.includes("salary")) {
    pool = DEMO_NAMES_BY_CATEGORY["Employment Law"];
  } else if (normalized.includes("housing") || normalized.includes("property") || normalized.includes("real estate") || normalized.includes("land")) {
    pool = DEMO_NAMES_BY_CATEGORY["Housing & Real Estate"];
  }

  const neededDemo = Math.max(0, 10 - realTagged.length);
  const demoProfiles: LawyerProfile[] = pool.slice(0, neededDemo).map((d, idx) => ({
    id: `demo-${idx + 1}`,
    name: d.name,
    specialty: d.spec,
    fee: formatInr(d.fee),
    experience: d.exp,
    bio: `Illustrative demonstration profile for ${d.spec}.`,
    isDemo: true,
    rating: Number((4.6 + (idx % 4) * 0.1).toFixed(1)),
    reviewCount: 18 + idx * 7,
    casesHandled: d.cases,
    location: d.loc,
    education: d.edu,
  }));

  return [...realTagged, ...demoProfiles];
}
