"use client";

import { useState } from "react";
import { ArrowUpRight, Bookmark, CalendarDays, CircleCheck, ClipboardList, GraduationCap, MapPin, Pencil, Plus, Search, University } from "lucide-react";
import { fields, formatDate, statuses, type Entry, type WorkspaceData } from "../lib/workspace";
import { ApplicationsTable, DeadlineList, type Edit, type View } from "./dashboard";

export function PageHead({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1><p>{description}</p></div>{children}</div>;
}

export function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return <section className="panel empty"><span className="stat-icon sage"><Bookmark size={21} /></span><h2>{title}</h2><p>{text}</p>{children}</section>;
}

function SearchField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <label className="filter-search"><Search size={17} /><input type="search" aria-label={label} placeholder={label + "…"} value={value} onChange={event => onChange(event.target.value)} /></label>;
}

function matches(query: string, ...entries: (Entry | undefined)[]) {
  return entries.flatMap(entry => Object.values(entry?.data ?? {})).some(value => value.toLowerCase().includes(query.trim().toLowerCase()));
}

export default function Views({ today, view, data, edit, saveProgram, shortlist, setShortlist, demo, email, signOut, account }: { today: string; view: View; data: WorkspaceData; edit: Edit; saveProgram: (program: Entry) => Promise<void>; shortlist: boolean; setShortlist: (value: boolean) => void; demo: boolean; email?: string; signOut: () => void; account: () => void }) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [selection, setSelection] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [updating, setUpdating] = useState<string>();
  const profile = data.profiles[0];
  const universityFor = (program: Entry) => data.universities.find(university => university.id === program.university_id);

  async function toggleShortlist(program: Entry) {
    setUpdating(program.id);
    setNotice("");
    try {
      await saveProgram({ ...program, data: { ...program.data, shortlist: program.data.shortlist === "yes" ? "" : "yes" } });
    } catch (exception) {
      setNotice(exception instanceof Error ? exception.message : "Could not update the shortlist.");
    } finally {
      setUpdating(undefined);
    }
  }

  if (view === "My Profile") return <>
    <PageHead title="My profile" description="Keep your background and study preferences up to date."><button className="button primary" onClick={() => edit("profiles", profile)}><Pencil size={16} /> {profile ? "Edit profile" : "Set up profile"}</button></PageHead>
    {profile ? <section className="panel profile-panel"><h2>{profile.data.name}</h2><dl>{fields.profiles.filter(field => field.key !== "name").map(field => <div key={field.key}><dt>{field.label}</dt><dd>{profile.data[field.key] || "Not provided"}</dd></div>)}</dl></section> :
      <Empty title="Make this workspace yours" text="Add your academic background, intended degree, destinations, and intake." />}
  </>;

  if (view === "Universities") {
    const entries = data.universities.filter(item => matches(query, item));
    return <>
      <PageHead title="Universities" description="Build a library of institutions you’re considering."><button className="button primary" onClick={() => edit("universities")}><Plus size={17} /> Add university</button></PageHead>
      <div className="filter-bar"><SearchField value={query} onChange={setQuery} label="Search universities" /></div>
      {entries.length ? <div className="cards-grid">{entries.map((entry, index) => <article className="panel catalog-card" key={entry.id}>
        <div className="catalog-top"><span className={"institution swatch-" + index % 4}><University size={22} /></span><button className="icon-button" aria-label={"Edit " + entry.data.name} onClick={() => edit("universities", entry)}><Pencil size={17} /></button></div>
        <h2>{entry.data.name}</h2><p><MapPin size={15} /> {[entry.data.city, entry.data.country].filter(Boolean).join(", ")}</p>
        {entry.data.description && <div className="catalog-description">{entry.data.description}</div>}
        <div className="catalog-actions"><button className="text-button" onClick={() => edit("programs", undefined, entry.id)}><Plus size={16} /> Add program</button>
          {/^https?:\/\//i.test(entry.data.website) && <a className="text-button" href={entry.data.website} target="_blank" rel="noreferrer">Official site <ArrowUpRight size={15} /></a>}</div>
      </article>)}</div> : <Empty title={query ? "No matching universities" : "Add your first university"} text={query ? "Try a different name, city, or country." : "Save an institution before adding its programs."} />}
    </>;
  }

  if (view === "Programs") {
    const entries = data.programs.filter(item => (!shortlist || item.data.shortlist === "yes") && matches(query, item, universityFor(item)));
    return <>
      <PageHead title="Programs" description="Explore your saved programs and shortlist the ones that fit."><button className="button primary" onClick={() => edit("programs")}><Plus size={17} /> Add program</button></PageHead>
      <div className="filter-bar"><SearchField value={query} onChange={setQuery} label="Search programs" /><button className={"button " + (shortlist ? "primary" : "outline")} aria-pressed={shortlist} onClick={() => setShortlist(!shortlist)}><Bookmark size={16} /> Shortlisted</button></div>
      {notice && <div className="notice error" role="alert">{notice}</div>}
      {entries.length ? <div className="cards-grid">{entries.map((entry, index) => {
        const university = universityFor(entry);
        const chosen = entry.data.shortlist === "yes";
        return <article className="panel catalog-card" key={entry.id}>
          <div className="catalog-top"><span className={"institution swatch-" + index % 4}><GraduationCap size={23} /></span><button className={"icon-button " + (chosen ? "chosen" : "")} aria-label={(chosen ? "Remove from shortlist " : "Shortlist ") + entry.data.name} aria-pressed={chosen} disabled={Boolean(updating)} onClick={() => toggleShortlist(entry)}><Bookmark size={18} fill={chosen ? "currentColor" : "none"} /></button></div>
          <h2>{entry.data.name}</h2><p>{university?.data.name}</p>
          <div className="tags">{[entry.data.degree, university?.data.country, entry.data.duration].filter(Boolean).map((value, index) => <span key={index}>{value}</span>)}</div>
          {entry.data.deadline && <p><CalendarDays size={14} /> {formatDate(entry.data.deadline)}</p>}
          <div className="catalog-actions"><button className="text-button" onClick={() => edit("programs", entry)}><Pencil size={15} /> Details</button><button className="text-button" onClick={() => edit("applications", undefined, entry.id)}><Plus size={16} /> Track application</button></div>
        </article>;
      })}</div> : <Empty title={query || shortlist ? "No matching programs" : "Add your first program"} text={shortlist ? "Use the bookmark on a saved program to add it to your shortlist." : "Save a program and attach it to a university in your library."} />}
    </>;
  }

  if (view === "Applications") {
    const entries = data.applications.filter(item => (!stage || item.data.status === stage) && matches(query, item, ...data.programs.filter(program => program.id === item.program_id).flatMap(program => [program, universityFor(program)])));
    return <>
      <PageHead title="Applications" description="Manage deadlines, requirements, checklists, and decisions."><button className="button primary" onClick={() => edit("applications")}><Plus size={17} /> New application</button></PageHead>
      <div className="filter-bar"><SearchField value={query} onChange={setQuery} label="Search applications" /><select aria-label="Filter by stage" value={stage} onChange={event => setStage(event.target.value)}><option value="">All stages</option>{statuses.map(status => <option key={status}>{status}</option>)}</select></div>
      <section className="panel"><ApplicationsTable data={data} entries={entries} edit={edit} /></section>
    </>;
  }

  if (view === "Compare") {
    const selected = data.programs.filter(program => selection.includes(program.id));
    return <>
      <PageHead title="Compare programs" description="Select up to three programs to compare their requirements and costs." />
      {!data.programs.length ? <Empty title="Save programs to compare" text="Programs from your library will be available here." /> : <>
        <div className="comparison-select">{data.programs.map(program => <label className="checkbox-row panel" key={program.id}><input type="checkbox" checked={selection.includes(program.id)} disabled={selection.length === 3 && !selection.includes(program.id)} onChange={event => setSelection(current => event.target.checked ? [...current, program.id] : current.filter(id => id !== program.id))} /><span><strong>{program.data.name}</strong><small>{universityFor(program)?.data.name}</small></span></label>)}</div>
        {selected.length > 0 && <div className="panel table-scroll"><table className="applications-table compare-table"><thead><tr><th>Program details</th>{selected.map(program => <th key={program.id}>{program.data.name}</th>)}</tr></thead><tbody>
          <tr><th>University</th>{selected.map(program => <td key={program.id}>{universityFor(program)?.data.name}</td>)}</tr>
          <tr><th>Country</th>{selected.map(program => <td key={program.id}>{universityFor(program)?.data.country}</td>)}</tr>
          {fields.programs.filter(field => !["name", "website"].includes(field.key)).map(field => <tr key={field.key}><th>{field.label}</th>{selected.map(program => <td key={program.id}>{field.type === "date" ? formatDate(program.data[field.key]) : program.data[field.key] || "—"}</td>)}</tr>)}
        </tbody></table></div>}
      </>}
    </>;
  }

  if (view === "Calendar") {
    const entries = data.applications.filter(item => item.data.deadline).sort((a, b) => a.data.deadline.localeCompare(b.data.deadline));
    const upcoming = entries.filter(item => item.data.deadline >= today);
    const past = entries.filter(item => item.data.deadline < today);
    return <>
      <PageHead title="Deadline calendar" description="See the dates you’ve recorded for your applications." />
      <section className="panel calendar-panel"><div className="panel-head"><h2>Upcoming deadlines</h2><CalendarDays size={19} /></div><DeadlineList today={today} data={data} entries={upcoming} edit={edit} /></section>
      {past.length > 0 && <section className="panel calendar-panel"><div className="panel-head"><h2>Past deadlines</h2><ClipboardList size={19} /></div><DeadlineList today={today} data={data} entries={past} edit={edit} /></section>}
    </>;
  }

  return <>
    <PageHead title="Settings" description="Manage your GradPath account and workspace." />
    <section className="panel profile-panel"><div className="settings-account"><div><h2>Account</h2><p>{demo ? "Demo changes are saved in this browser." : email || "Signed in"}</p></div>
      <button className="button outline" onClick={demo ? account : signOut}>{demo ? "Account setup" : "Sign out"}</button></div>
      <p className="settings-privacy"><CircleCheck size={17} /> {demo ? "This workspace contains sample data." : "Your workspace is private to your account."}</p>
    </section>
  </>;
}
