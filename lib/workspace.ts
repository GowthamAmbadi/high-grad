export const statuses = ["Researching", "Shortlisted", "Preparing application", "Ready to submit", "Submitted", "Under review", "Decision received", "Offer accepted", "Enrollment completed"] as const;
export const outcomes = ["Conditional offer", "Unconditional offer", "Waitlisted", "Rejected", "Withdrawn", "Deferred"] as const;
export const kinds = ["profiles", "universities", "programs", "applications"] as const;
export type Kind = typeof kinds[number];
export type Data = Record<string, string>;
export type History = { at: string; status: string; outcome: string };
export type Entry = {
  id: string;
  version: number;
  data: Data;
  university_id?: string;
  program_id?: string;
  history?: History[];
};
export type WorkspaceData = Record<Kind, Entry[]>;
export const emptyWorkspace = (): WorkspaceData => ({ profiles: [], universities: [], programs: [], applications: [] });

export type Field = { key: string; label: string; type?: string; required?: boolean; options?: readonly string[]; placeholder?: string };
export const fields: Record<Kind, Field[]> = {
  profiles: [
    { key: "name", label: "Full name", required: true },
    { key: "residence", label: "Country of residence" }, { key: "nationality", label: "Nationality" },
    { key: "education", label: "Current education level" }, { key: "qualifications", label: "Qualifications and grades", type: "textarea" },
    { key: "experience", label: "Professional experience", type: "textarea" }, { key: "destinations", label: "Preferred destinations" },
    { key: "degree", label: "Intended degree" }, { key: "subjects", label: "Preferred fields of study" },
    { key: "intake", label: "Target intake", placeholder: "e.g. September 2027" }, { key: "budget", label: "Estimated budget and currency" },
    { key: "scores", label: "Examination scores", type: "textarea" },
  ],
  universities: [
    { key: "name", label: "University name", required: true }, { key: "country", label: "Country", required: true },
    { key: "city", label: "City" }, { key: "sector", label: "Institution type", options: ["Public", "Private", "Other"] },
    { key: "ranking", label: "Global ranking and source" }, { key: "website", label: "Official website", type: "url" },
    { key: "living", label: "Estimated living costs and currency" }, { key: "campus", label: "Campus information" },
    { key: "scholarships", label: "Available scholarships", type: "textarea" }, { key: "description", label: "Description", type: "textarea" },
  ],
  programs: [
    { key: "name", label: "Program name", required: true }, { key: "degree", label: "Degree type", required: true, placeholder: "e.g. MSc, MBA, PhD" },
    { key: "specialization", label: "Specialisation" }, { key: "duration", label: "Duration" },
    { key: "language", label: "Language of instruction" }, { key: "tuition", label: "Tuition and currency" },
    { key: "intake", label: "Intake" }, { key: "deadline", label: "Program deadline", type: "date" },
    { key: "website", label: "Official program URL", type: "url" }, { key: "academic", label: "Academic requirements", type: "textarea" },
    { key: "exams", label: "Examination requirements", type: "textarea" },
  ],
  applications: [
    { key: "status", label: "Stage", options: statuses, required: true }, { key: "outcome", label: "Outcome", options: outcomes },
    { key: "deadline", label: "Application deadline", type: "date" }, { key: "fee", label: "Application fee and currency" },
    { key: "requirements", label: "Requirements", type: "textarea" }, { key: "notes", label: "Notes", type: "textarea" },
  ],
};

export type DocumentItem = { label: string; done: boolean };
export function documentItems(data: Data): DocumentItem[] {
  return data.documents?.split("\n").filter(Boolean).map(line => ({
    label: line.replace(/^\[[ x]\]\s*/, ""),
    done: line.startsWith("[x]"),
  })) ?? [];
}

export function dated(offset: number, reference?: string) {
  const date = reference ? new Date(reference + "T12:00:00") : new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  const value = new Date(date + "T12:00:00");
  return Number.isNaN(+value) ? "—" : new Intl.DateTimeFormat("en-US", options).format(value);
}

function entry(id: string, data: Data, parent?: { university_id?: string; program_id?: string }): Entry {
  return { id, version: 1, data, ...parent };
}

export function demoWorkspace(today: string): WorkspaceData {
  return {
    profiles: [entry("profile", { name: "Alex Morgan", degree: "Master’s", intake: "Fall 2027", destinations: "United Kingdom, Netherlands, Canada", subjects: "Data science and design" })],
    universities: [
      entry("edinburgh", { name: "University of Edinburgh", city: "Edinburgh", country: "United Kingdom", website: "https://www.ed.ac.uk" }),
      entry("delft", { name: "TU Delft", city: "Delft", country: "Netherlands", website: "https://www.tudelft.nl/en" }),
      entry("toronto", { name: "University of Toronto", city: "Toronto", country: "Canada", website: "https://www.utoronto.ca" }),
      entry("melbourne", { name: "University of Melbourne", city: "Melbourne", country: "Australia", website: "https://www.unimelb.edu.au" }),
      entry("helsinki", { name: "University of Helsinki", city: "Helsinki", country: "Finland", website: "https://www.helsinki.fi/en" }),
    ],
    programs: [
      entry("data", { name: "Data Science", degree: "MSc", shortlist: "yes" }, { university_id: "edinburgh" }),
      entry("design", { name: "Design for Interaction", degree: "MSc", shortlist: "yes" }, { university_id: "delft" }),
      entry("computing", { name: "Applied Computing", degree: "MSc", shortlist: "yes" }, { university_id: "toronto" }),
      entry("info", { name: "Information Technology", degree: "Master’s", shortlist: "yes" }, { university_id: "melbourne" }),
      entry("analytics", { name: "Data Science", degree: "MSc" }, { university_id: "helsinki" }),
      entry("ai", { name: "Artificial Intelligence", degree: "MSc", shortlist: "yes" }, { university_id: "edinburgh" }),
      entry("architecture", { name: "Architecture", degree: "MSc" }, { university_id: "delft" }),
      entry("statistics", { name: "Statistics", degree: "MSc" }, { university_id: "toronto" }),
    ],
    applications: [
      entry("app-edinburgh", { status: "Preparing application", deadline: dated(5, today), action: "Application deadline", documents: "[x] Academic transcript\n[ ] Statement of purpose\n[ ] Reference letter" }, { program_id: "data" }),
      entry("app-delft", { status: "Submitted", deadline: dated(12, today), action: "Portfolio submission", documents: "[x] Academic transcript\n[ ] Portfolio" }, { program_id: "design" }),
      entry("app-toronto", { status: "Under review", deadline: dated(18, today), action: "Supporting documents", documents: "[x] Résumé\n[ ] Reference letter" }, { program_id: "computing" }),
      entry("app-melbourne", { status: "Decision received", outcome: "Unconditional offer" }, { program_id: "info" }),
      entry("app-ai", { status: "Preparing application" }, { program_id: "ai" }),
      entry("app-helsinki", { status: "Submitted" }, { program_id: "analytics" }),
    ],
  };
}
