"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Bell, Bookmark, CalendarDays, ChevronDown, ChevronRight, ClipboardList, Compass, GitCompareArrows, GraduationCap, LayoutGrid, Menu, Search, Settings, University, UserRound, X } from "lucide-react";
import { createClient, type Session } from "@supabase/supabase-js";
import { demoWorkspace, emptyWorkspace, dated, type Entry, type Kind, type WorkspaceData } from "../lib/workspace";
import Dashboard, { DeadlineList, deadlines, initials, resolveProgram, type Edit, type View } from "./dashboard";
import { Editor, Modal, type Editing } from "./editor";
import Views from "./views";

const demoKey = "gradpath-demo-v1";
const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const cloud = Boolean(serviceUrl && publishableKey);
const navigation = [
  { label: "Workspace", links: [
    { name: "Overview", icon: LayoutGrid }, { name: "My Profile", icon: UserRound }, { name: "Universities", icon: University },
    { name: "Programs", icon: GraduationCap }, { name: "Applications", icon: ClipboardList },
  ] },
  { label: "Planning", links: [
    { name: "Compare", icon: GitCompareArrows }, { name: "Calendar", icon: CalendarDays },
  ] },
] as const;

async function cloudRequest<T>(token: string, update?: { kind: Kind; entry: Entry }, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/workspace", {
    method: update ? "PUT" : "GET",
    headers: { Authorization: "Bearer " + token, ...(update ? { "Content-Type": "application/json" } : {}) },
    body: update ? JSON.stringify(update) : undefined,
    cache: "no-store",
    signal,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "The workspace request failed.");
  return body as T;
}

export default function Workspace({ initialDay }: { initialDay: string }) {
  const [today, setToday] = useState(initialDay);
  const [auth] = useState(() => serviceUrl && publishableKey && typeof window !== "undefined" ? createClient(serviceUrl, publishableKey) : null);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(cloud);
  const [workspaceLoading, setWorkspaceLoading] = useState(cloud);
  const [workspaceOwner, setWorkspaceOwner] = useState<string>();
  const [workspaceError, setWorkspaceError] = useState("");
  const [reload, setReload] = useState(0);
  const [data, setData] = useState<WorkspaceData>(() => cloud ? emptyWorkspace() : demoWorkspace(initialDay));
  const [view, setView] = useState<View>("Overview");
  const [shortlist, setShortlist] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [editor, setEditor] = useState<Editing>();
  const [panel, setPanel] = useState<"search" | "notifications" | "account">();
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [register, setRegister] = useState(false);
  const [authNote, setAuthNote] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    const localDay = dated(0);
    setToday(localDay);
    if (auth) {
      const { data: subscription } = auth.auth.onAuthStateChange((event, next) => {
        setSession(next);
        setAuthLoading(false);
        if (!next && event === "SIGNED_OUT") {
          setWorkspaceOwner(undefined);
          setData(emptyWorkspace());
          setEditor(undefined);
        }
      });
      return () => subscription.subscription.unsubscribe();
    }
    if (!cloud) {
      try {
        const saved = localStorage.getItem(demoKey);
        setData(saved ? JSON.parse(saved) as WorkspaceData : demoWorkspace(localDay));
      } catch {
        setToast("Saved demo data could not be loaded.");
      }
    }
  }, [auth]);

  const token = session?.access_token;
  const owner = session?.user.id;
  useEffect(() => {
    if (!token || !owner || (workspaceOwner === owner && reload === 0)) return;
    const abort = new AbortController();
    setWorkspaceLoading(true);
    setWorkspaceError("");
    cloudRequest<WorkspaceData>(token, undefined, abort.signal).then(next => {
      setData(next);
      setWorkspaceOwner(owner);
      setReload(0);
      if (!next.profiles.length) setView("My Profile");
    }).catch(exception => {
      if (!abort.signal.aborted) setWorkspaceError(exception.message);
    }).finally(() => { if (!abort.signal.aborted) setWorkspaceLoading(false); });
    return () => abort.abort();
  }, [token, owner, workspaceOwner, reload]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 4000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearch("");
        setPanel("search");
      }
    }
    if (cloud && !session || editor || panel) return;
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [session, editor, panel]);

  function go(next: View) {
    setView(next);
    setMobileNav(false);
    if (next !== "Programs") setShortlist(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function explore(onlyShortlist: boolean) {
    go("Programs");
    setShortlist(onlyShortlist);
  }

  const edit: Edit = (kind, entry, parent) => {
    setPanel(undefined);
    setEditor({ kind, entry, parent });
  };

  async function save(kind: Kind, entry: Entry) {
    const previous = data[kind].find(item => item.id === entry.id);
    let stored: Entry;
    if (cloud) {
      if (!token) throw new Error("Sign in to save changes.");
      stored = await cloudRequest<Entry>(token, { kind, entry });
    } else {
      const changed = kind === "applications" && (!previous || previous.data.status !== entry.data.status || previous.data.outcome !== entry.data.outcome);
      stored = {
        ...entry,
        version: (previous?.version ?? 0) + 1,
        ...(changed ? { history: [...(previous?.history ?? []), { at: new Date().toISOString(), status: entry.data.status, outcome: entry.data.outcome ?? "" }] } : {}),
      };
    }
    const updated = !previous || kind === "applications"
      ? [stored, ...data[kind].filter(item => item.id !== stored.id)]
      : data[kind].map(item => item.id === stored.id ? stored : item);
    const next = { ...data, [kind]: updated };
    if (!cloud) localStorage.setItem(demoKey, JSON.stringify(next));
    setData(next);
    setToast(kind === "applications" ? "Application saved" : "Changes saved");
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || authBusy) return;
    setAuthBusy(true);
    setAuthError("");
    setAuthNote("");
    const form = new FormData(event.currentTarget);
    const credentials = { email: String(form.get("email")).trim(), password: String(form.get("password")) };
    try {
      const result = register
        ? await auth.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin } })
        : await auth.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (register && !result.data.session) setAuthNote("Check your email for a confirmation link, then sign in.");
    } catch (exception) {
      setAuthError(exception instanceof Error ? exception.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    const result = await auth?.auth.signOut();
    if (result?.error) setToast(result.error.message);
    else go("Overview");
  }

  if (cloud && !session) return <main className="auth-page">
    <div className="auth-art"><div><Brand /><h1>Your academic journey starts here.</h1><p>Keep your programs, applications, and next deadlines in one workspace.</p></div></div>
    <section className="auth-panel">
      {authLoading ? <p role="status">Loading account…</p> : <form className="auth-form" onSubmit={submitAuth}>
        <h2>{register ? "Create your account" : "Welcome back"}</h2><p>{register ? "Start planning your higher studies." : "Sign in to your GradPath workspace."}</p>
        <label className="field">Email address<input type="email" name="email" autoComplete="email" required /></label>
        <label className="field">Password<input type="password" name="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} required /></label>
        {authError && <div className="notice error" role="alert">{authError}</div>}{authNote && <div className="notice" role="status">{authNote}</div>}
        <button className="button primary" disabled={authBusy}>{authBusy ? "Please wait…" : register ? "Create account" : "Sign in"}<ArrowRight size={17} /></button>
        <button className="text-button" type="button" onClick={() => { setRegister(!register); setAuthError(""); setAuthNote(""); }}>{register ? "Already have an account? Sign in" : "New to GradPath? Create an account"}</button>
      </form>}
    </section>
  </main>;

  const profile = data.profiles[0]?.data;
  const name = profile?.name || session?.user.email?.split("@")[0] || "Student";
  const upcoming = deadlines(data).filter(entry => entry.data.deadline >= today);
  const loading = cloud && !workspaceError && (workspaceLoading || workspaceOwner !== owner);
  const searchTerm = search.trim().toLowerCase();
  const searchResults = searchTerm ? (["universities", "programs", "applications"] as const).flatMap(kind => data[kind].map(entry => {
    const related = kind === "applications" ? resolveProgram(data, entry) : undefined;
    return { kind, entry, name: entry.data.name || related?.program?.data.name || "Application", detail: related?.university?.data.name || entry.data.country || (kind === "programs" ? data.universities.find(university => university.id === entry.university_id)?.data.name : "") || "", category: kind.slice(0, -1).replace("universitie", "university") };
  })).filter(item => [item.name, item.detail, item.entry.data.status].some(value => value?.toLowerCase().includes(searchTerm))).slice(0, 12) : [];

  return <div className="shell">
    {mobileNav && <button className="nav-overlay" aria-label="Close sidebar" onClick={() => setMobileNav(false)} />}
    <aside className={"sidebar " + (mobileNav ? "open" : "")}>
      <div className="sidebar-top"><button className="brand-button" onClick={() => go("Overview")}><Brand /></button><button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X size={19} /></button></div>
      <nav aria-label="Workspace navigation" className="navigation">{navigation.map(group => <div className="nav-group" key={group.label}>
        <div className="nav-title">{group.label}</div>
        {group.links.map(link => <button key={link.name} className={"nav-link " + (view === link.name ? "active" : "")} aria-current={view === link.name ? "page" : undefined} onClick={() => link.name === "Programs" ? explore(false) : go(link.name)}><link.icon size={18} strokeWidth={1.8} /><span>{link.name}</span>{view === link.name && <ChevronRight className="nav-chevron" size={15} />}</button>)}
      </div>)}</nav>
      <div className="sidebar-bottom">
        {profile?.intake && <button className="intake-card" onClick={() => go("My Profile")}><span className="intake-icon"><Compass size={19} /></span><span><small>Target intake</small><strong>{profile.intake}</strong></span><ChevronRight size={15} /></button>}
        <button className={"nav-link " + (view === "Settings" ? "active" : "")} onClick={() => go("Settings")}><Settings size={18} strokeWidth={1.8} /><span>Settings</span></button>
        <button className="sidebar-profile" onClick={() => go("My Profile")}><span className="avatar">{initials(name)}</span><span><strong>{name}</strong><small>Student workspace</small></span><ChevronDown size={15} /></button>
      </div>
    </aside>

    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumbs"><button className="icon-button menu-button" aria-label="Open navigation" aria-expanded={mobileNav} onClick={() => setMobileNav(true)}><Menu size={21} /></button><span>Workspace</span><ChevronRight size={14} /><strong>{view}</strong></div>
        <div className="top-actions">
          {!cloud && <span className="demo-chip"><i /> Demo workspace</span>}
          <button className="global-search" aria-label="Search workspace" onClick={() => { setSearch(""); setPanel("search"); }}><Search size={17} /><span>Search workspace</span><kbd>Ctrl K</kbd></button>
          <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setPanel("notifications")}><Bell size={19} />{upcoming.length > 0 && <i />}</button>
        </div>
      </header>
      <main className="content" id="main-content">
        {loading ? <section className="panel empty" role="status"><p>Loading your workspace…</p></section>
          : workspaceError ? <section className="panel empty" role="alert"><h2>Workspace unavailable</h2><p>{workspaceError}</p><button className="button primary" onClick={() => setReload(value => value + 1)}>Retry</button></section>
          : view === "Overview" ? <Dashboard today={today} data={data} go={go} edit={edit} explore={explore} />
          : <Views key={view} today={today} view={view} data={data} edit={edit} saveProgram={entry => save("programs", entry)} shortlist={shortlist} setShortlist={setShortlist} demo={!cloud} email={session?.user.email} signOut={signOut} account={() => setPanel("account")} />}
      </main>
    </div>
    {editor && <Editor key={editor.kind + (editor.entry?.id ?? "")} editing={editor} data={data} close={() => setEditor(undefined)} save={save} prerequisite={kind => setEditor({ kind })} />}
    {panel === "search" && <Modal title="Search workspace" close={() => setPanel(undefined)}>
      <div className="modal-content"><label className="filter-search modal-search"><Search size={18} /><input autoFocus type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label="Search terms" placeholder="Search universities, programs, or applications…" /></label>
        {searchTerm && !searchResults.length && <p className="inline-empty">No matching entries.</p>}
        <div className="search-results">{searchResults.map(result => <button key={result.entry.id} onClick={() => {
          go(result.kind === "universities" ? "Universities" : result.kind === "programs" ? "Programs" : "Applications");
          edit(result.kind, result.entry);
        }}><Bookmark size={16} /><span><strong>{result.name}</strong><small>{result.detail ? result.detail + " · " : ""}{result.category}</small></span><ArrowRight size={16} /></button>)}</div>
      </div>
    </Modal>}
    {panel === "notifications" && <Modal title="Upcoming deadlines" close={() => setPanel(undefined)}><div className="modal-content"><DeadlineList today={today} data={data} entries={upcoming} edit={edit} /></div></Modal>}
    {panel === "account" && <Modal title="Connect a GradPath account" close={() => setPanel(undefined)}><div className="modal-content prose"><p>This installation is running in demo mode. To enable sign-up and private cloud workspaces, connect a Supabase project using the setup instructions in the GradPath README.</p></div></Modal>}
    <div className="toast-container" role="status" aria-live="polite">{toast && <span className="toast">{toast}</span>}</div>
  </div>;
}

function Brand() {
  return <span className="brand"><span className="brand-mark"><GraduationCap size={24} strokeWidth={1.8} /></span><span>GradPath<span className="brand-dot">.</span></span></span>;
}
