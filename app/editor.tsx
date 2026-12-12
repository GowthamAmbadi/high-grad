"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, ClipboardList, Plus, Trash2, X } from "lucide-react";
import { documentItems, fields, type DocumentItem, type Entry, type Kind, type WorkspaceData } from "../lib/workspace";

export function Modal({ title, close, children, wide = false }: { title: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="modal-title" className={wide ? "modal wide" : "modal"} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="modal-shell">
      <header className="modal-header"><h2 id="modal-title">{title}</h2><button type="button" className="icon-button" aria-label="Close dialog" onClick={close}><X size={20} /></button></header>
      {children}
    </div>
  </dialog>;
}

const singular = { profiles: "profile", universities: "university", programs: "program", applications: "application" };

export type Editing = { kind: Kind; entry?: Entry; parent?: string };

export function Editor({ editing, data, close, save, prerequisite }: { editing: Editing; data: WorkspaceData; close: () => void; save: (kind: Kind, entry: Entry) => Promise<void>; prerequisite: (kind: Kind) => void }) {
  const { kind, entry, parent } = editing;
  const [documents, setDocuments] = useState<DocumentItem[]>(() => documentItems(entry?.data ?? {}));
  const [documentName, setDocumentName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const parentKind = kind === "applications" ? "programs" : kind === "programs" ? "universities" : undefined;
  const needsParent = parentKind && !data[parentKind].length;
  const title = kind === "profiles" ? (entry ? "Edit profile" : "Set up your profile") : (entry ? "Edit " : "Add ") + singular[kind];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(fields[kind].map(field => [field.key, String(form.get(field.key) ?? "").trim()]));
    if (kind === "programs") values.shortlist = form.has("shortlist") ? "yes" : "";
    if (kind === "applications") values.documents = documents.map(item => "[" + (item.done ? "x" : " ") + "] " + item.label).join("\n");
    const relation = String(form.get("parent") ?? "");
    setSaving(true);
    setError("");
    try {
      await save(kind, {
        ...entry,
        id: entry?.id ?? crypto.randomUUID(),
        version: entry?.version ?? 0,
        data: { ...entry?.data, ...values },
        ...(kind === "programs" ? { university_id: relation } : {}),
        ...(kind === "applications" ? { program_id: relation } : {}),
      });
      close();
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  function addDocument() {
    const label = documentName.trim();
    if (!label) return;
    setDocuments([...documents, { label, done: false }]);
    setDocumentName("");
  }

  return <Modal title={title} close={() => { if (!saving) close(); }} wide>
    {needsParent ? <div className="modal-content prerequisite">
      <ClipboardList size={30} /><p>Add a {singular[parentKind]} before creating a {singular[kind]}.</p>
      <button className="button primary" onClick={() => prerequisite(parentKind)}><Plus size={17} /> Add {singular[parentKind]}</button>
    </div> : <form onSubmit={submit}>
      <div className="modal-content form-grid">
        {parentKind && <label className="field span-all">{parentKind === "programs" ? "Program" : "University"}<select name="parent" required defaultValue={parent ?? entry?.program_id ?? entry?.university_id ?? ""}>
          <option value="">Select a {singular[parentKind]}</option>
          {data[parentKind].map(item => <option key={item.id} value={item.id}>{item.data.name}{parentKind === "programs" ? " · " + (data.universities.find(university => university.id === item.university_id)?.data.name ?? "") : ""}</option>)}
        </select></label>}
        {fields[kind].map(field => {
          const value = entry?.data[field.key] ?? (field.key === "status" ? "Researching" : "");
          return <label key={field.key} className={"field " + (field.type === "textarea" ? "span-all" : "")}>
            {field.label}{field.required && <span className="required"> *</span>}
            {field.options ? <select name={field.key} defaultValue={value} required={field.required}>
              {!field.required && <option value="">None selected</option>}{field.options.map(option => <option key={option}>{option}</option>)}
            </select> : field.type === "textarea" ? <textarea name={field.key} defaultValue={value} rows={2} maxLength={12000} /> :
              <input name={field.key} type={field.type ?? "text"} defaultValue={value} placeholder={field.placeholder} required={field.required} maxLength={1000} />}
          </label>;
        })}
        {kind === "programs" && <label className="checkbox-row span-all"><input type="checkbox" name="shortlist" defaultChecked={entry?.data.shortlist === "yes"} /> Shortlist this program</label>}
        {kind === "applications" && <section className="span-all checklist">
          <h3>Document checklist</h3>
          {documents.map((item, index) => <div className="checklist-row" key={index}>
            <label className="checkbox-row"><input type="checkbox" checked={item.done} onChange={event => setDocuments(documents.map((document, number) => number === index ? { ...document, done: event.target.checked } : document))} /> {item.label}</label>
            <button type="button" className="icon-button" aria-label={"Remove " + item.label} onClick={() => setDocuments(documents.filter((_, number) => index !== number))}><Trash2 size={15} /></button>
          </div>)}
          <div className="document-add"><input aria-label="New checklist item" placeholder="e.g. Academic transcript" value={documentName} onChange={event => setDocumentName(event.target.value)} maxLength={200} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addDocument(); } }} /><button className="button outline" type="button" disabled={!documentName.trim()} onClick={addDocument}><Plus size={16} /> Add item</button></div>
        </section>}
        {kind === "applications" && entry?.history?.length ? <section className="span-all checklist"><h3>Status history</h3><ul className="history">{[...entry.history].reverse().map((change, index) => <li key={index}><span>{change.status}{change.outcome ? " · " + change.outcome : ""}</span><time dateTime={change.at}>{new Date(change.at).toLocaleDateString()}</time></li>)}</ul></section> : null}
        {error && <p role="alert" className="notice error span-all">{error}</p>}
      </div>
      <footer className="modal-footer"><button type="button" className="button outline" onClick={close} disabled={saving}>Cancel</button><button className="button primary" disabled={saving}><Check size={17} /> {saving ? "Saving…" : "Save changes"}</button></footer>
    </form>}
  </Modal>;
}
