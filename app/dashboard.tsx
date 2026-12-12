"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, Bookmark, CalendarDays, CircleCheck, ClipboardList, Clock3, GraduationCap, Plus, Telescope, Trophy, University } from "lucide-react";
import { formatDate, type Entry, type WorkspaceData } from "../lib/workspace";

export type View = "Overview" | "My Profile" | "Universities" | "Programs" | "Applications" | "Compare" | "Calendar" | "Settings";
export type Edit = (kind: "profiles" | "universities" | "programs" | "applications", entry?: Entry, parent?: string) => void;

const groups = [
  { label: "Preparing", color: "#4a745f", statuses: ["Researching", "Shortlisted", "Preparing application", "Ready to submit"] },
  { label: "Submitted", color: "#9eae91", statuses: ["Submitted"] },
  { label: "Under review", color: "#e6b976", statuses: ["Under review"] },
  { label: "Decided", color: "#ad9bc3", statuses: ["Decision received", "Offer accepted", "Enrollment completed"] },
];

export function resolveProgram(data: WorkspaceData, application: Entry) {
  const program = data.programs.find(item => item.id === application.program_id);
  const university = data.universities.find(item => item.id === program?.university_id);
  return { program, university };
}

export function deadlines(data: WorkspaceData) {
  return data.applications.filter(item => item.data.deadline).sort((a, b) => a.data.deadline.localeCompare(b.data.deadline));
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();

export function Stage({ entry }: { entry: Entry }) {
  const stage = entry.data.status;
  const tone = entry.data.outcome?.includes("offer") || stage === "Offer accepted" ? "green"
    : stage === "Under review" ? "purple" : stage === "Submitted" ? "blue"
    : ["Rejected", "Withdrawn"].includes(entry.data.outcome) ? "red" : "amber";
  return <span className={"badge " + tone}><i />{entry.data.outcome || (stage === "Preparing application" ? "Preparing" : stage)}</span>;
}

export function ApplicationsTable({ data, entries, edit }: { data: WorkspaceData; entries: Entry[]; edit: Edit }) {
  if (!entries.length) return <div className="inline-empty">Your tracked applications will appear here.</div>;
  return <div className="table-scroll"><table className="applications-table">
    <thead><tr><th>University & program</th><th>Status</th><th>Deadline</th><th><span className="sr-only">Open</span></th></tr></thead>
    <tbody>{entries.map((entry, index) => {
      const { program, university } = resolveProgram(data, entry);
      return <tr key={entry.id}>
        <td><div className="table-name"><span className={"institution swatch-" + index % 4} aria-hidden="true"><University size={17} /></span><span><strong>{university?.data.name ?? "University"}</strong><small>{program?.data.degree} {program?.data.name}</small></span></div></td>
        <td><Stage entry={entry} /></td>
        <td>{formatDate(entry.data.deadline, { month: "short", day: "numeric" })}</td>
        <td><button className="icon-button table-open" title="Open application" aria-label={"Open " + program?.data.name + " application"} onClick={() => edit("applications", entry)}><ArrowUpRight size={17} /></button></td>
      </tr>;
    })}</tbody>
  </table></div>;
}

export function DeadlineList({ today, data, entries, edit }: { today: string; data: WorkspaceData; entries: Entry[]; edit: Edit }) {
  if (!entries.length) return <div className="inline-empty">No upcoming application deadlines.</div>;
  return <div className="deadline-list">{entries.map(entry => {
    const { university, program } = resolveProgram(data, entry);
    const remaining = Math.round((Date.parse(entry.data.deadline) - Date.parse(today)) / 86400000);
    const relative = remaining === 0 ? "Today" : remaining < 0 ? Math.abs(remaining) + "d past" : remaining + " days";
    return <button className="deadline-row" key={entry.id} onClick={() => edit("applications", entry)}>
      <span className="date-tile"><small>{formatDate(entry.data.deadline, { month: "short" })}</small><strong>{Number(entry.data.deadline.slice(-2))}</strong></span>
      <span className="deadline-name"><strong>{entry.data.action || program?.data.name || "Application deadline"}</strong><small>{university?.data.name}</small></span>
      <span className={"time-pill " + (remaining <= 7 ? "soon" : "")}>{relative}</span>
    </button>;
  })}</div>;
}

export default function Dashboard({ today, data, go, edit, explore }: { today: string; data: WorkspaceData; go: (view: View) => void; edit: Edit; explore: (shortlisted: boolean) => void }) {
  const shortlist = data.programs.filter(item => item.data.shortlist === "yes").length;
  const offers = data.applications.filter(item => item.data.outcome?.includes("offer") || item.data.status === "Offer accepted" || item.data.status === "Enrollment completed").length;
  const upcoming = deadlines(data).filter(item => item.data.deadline >= today);
  const stats = [
    { label: "Saved programs", value: data.programs.length, icon: Bookmark, color: "sage", detail: "Your program library", open: () => explore(false) },
    { label: "Shortlisted", value: shortlist, icon: CircleCheck, color: "violet", detail: "Programs on your list", open: () => explore(true) },
    { label: "Applications", value: data.applications.length, icon: ClipboardList, color: "sand", detail: "Across all stages", open: () => go("Applications") },
    { label: "Offers received", value: offers, icon: Trophy, color: "rose", detail: "Conditional & unconditional", open: () => go("Applications") },
  ];
  let stop = 0;
  const segments = groups.map(group => {
    const count = data.applications.filter(item => group.statuses.includes(item.data.status)).length;
    const start = stop;
    stop += data.applications.length ? count / data.applications.length * 100 : 0;
    return { ...group, count, slice: group.color + " " + start + "% " + stop + "%" };
  });

  return <>
    <div className="hero">
      <div className="hero-copy">
        <span className="hero-kicker"><GraduationCap size={16} /> HIGHER STUDIES WORKSPACE</span>
        <h1>Your academic journey</h1>
        <p>Manage your future, one step at a time.</p>
        <div className="hero-actions">
          <button className="button hero-primary" onClick={() => edit("applications")}><Plus size={17} /> New application</button>
          <button className="button hero-secondary" onClick={() => explore(false)}><Telescope size={16} /> Explore programs <ArrowRight size={15} /></button>
        </div>
      </div>
    </div>

    <section className="summary-section" aria-labelledby="overview-heading">
      <div className="summary-heading"><h2 id="overview-heading">At a glance</h2><span><CalendarDays size={15} /> {formatDate(today, { weekday: "long", month: "long", day: "numeric" })}</span></div>
      <div className="stats-grid">{stats.map(stat => <button key={stat.label} className="stat-card" onClick={stat.open}>
        <span className="stat-top"><span className={"stat-icon " + stat.color}><stat.icon size={20} strokeWidth={1.8} /></span><ArrowUpRight size={16} className="stat-arrow" /></span>
        <span className="stat-label">{stat.label}</span><strong className="stat-value">{stat.value}</strong><span className="stat-detail">{stat.detail}</span>
      </button>)}</div>
    </section>

    <div className="overview-grid">
      <section className="panel pipeline">
        <div className="panel-head"><div><h2>Application overview</h2><p>Track where each application stands.</p></div><button className="icon-button" aria-label="View applications" onClick={() => go("Applications")}><ArrowUpRight size={19} /></button></div>
        <div className="pipeline-body">
          <div className="donut" role="img" aria-label={segments.map(segment => segment.label + " " + segment.count).join(", ")} style={{ background: data.applications.length ? "conic-gradient(" + segments.map(segment => segment.slice).join(",") + ")" : "#e8ede6" }}>
            <span><strong>{data.applications.length}</strong><small>Applications</small></span>
          </div>
          <ul className="chart-legend">{segments.map(segment => <li key={segment.label}><span className="legend-dot" style={{ background: segment.color }} /><span>{segment.label}</span><strong>{segment.count}</strong></li>)}</ul>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head"><div><h2>Upcoming deadlines</h2><p>What’s coming up next on your list.</p></div><span className="panel-icon"><Clock3 size={18} /></span></div>
        <DeadlineList today={today} data={data} entries={upcoming.slice(0, 3)} edit={edit} />
        <button className="text-button panel-footer" onClick={() => go("Calendar")}>View calendar <ArrowRight size={15} /></button>
      </section>
    </div>

    <section className="panel recent">
      <div className="panel-head"><div><h2>Recent applications</h2><p>Pick up where you left off.</p></div><button className="button outline" onClick={() => go("Applications")}>View all <ArrowDownRight size={15} /></button></div>
      <ApplicationsTable data={data} entries={data.applications.slice(0, 3)} edit={edit} />
    </section>
  </>;
}
