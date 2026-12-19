"use client";

import { useEffect, useState } from "react";
import {
  AR_OPTIONS, SCHOOL, countWarnings, fileName, isBold, optionColumns, optionLabel, questionLabel, totalMarks, Paper,
} from "../lib/paper.ts";

// Vercel rejects request bodies over 4.5 MB.
const MAX_UPLOAD = 4_300_000;

async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`"${file.name}" could not be opened. Please use a JPG or PNG photo.`);
  });
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not prepare the photo."))), "image/jpeg", 0.8));
}

function Edit({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  return (
    <span
      className="edit" role="textbox" aria-label={label} tabIndex={0}
      contentEditable="plaintext-only" suppressContentEditableWarning
      onBlur={(e) => onChange((e.currentTarget.textContent ?? "").replace(/\s+/g, " ").trim())}
    >
      {value}
    </span>
  );
}

export default function Home() {
  const [password, setPassword] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [paper, setPaper] = useState<Paper | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setPassword(localStorage.getItem("password") ?? "");
    // Phones often reload a page after switching apps; keep the paper and its edits.
    const saved = Paper.safeParse(JSON.parse(sessionStorage.getItem("paper") ?? "null"));
    if (saved.success) setPaper(saved.data);
  }, []);
  useEffect(() => { if (paper) sessionStorage.setItem("paper", JSON.stringify(paper)); }, [paper]);
  // The browser uses the page title as the PDF's file name.
  useEffect(() => { document.title = paper ? fileName(paper) : "Assignment Maker"; }, [paper]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (paper && !confirm("This replaces the paper below, including your edits. Continue?")) return;
    setBusy(true);
    setError("");
    try {
      const photos = await Promise.all(files.map(shrink));
      if (photos.reduce((n, b) => n + b.size, 0) > MAX_UPLOAD) throw new Error("These photos are too large together. Please upload fewer.");
      const form = new FormData();
      form.set("password", password);
      photos.forEach((b, i) => form.append("photos", b, `${i}.jpg`));
      const res = await fetch("/api/extract", { method: "POST", body: form });
      const data = await res.json().catch(() => ({ error: "The server took too long. Please try again with fewer photos." }));
      if (!res.ok || data.error) throw new Error(data.error);
      localStorage.setItem("password", password);
      if (!data.sections.length) throw new Error(data.notes[0] ?? "No questions were found in these photos.");
      setPaper(data);
    } catch (err) {
      setError(err instanceof TypeError ? "No connection. Check your internet and try again." : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function downloadWord() {
    const { docxBlob } = await import("../lib/docx.ts");
    const url = URL.createObjectURL(await docxBlob(paper!));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${fileName(paper!)}.docx` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const edit = (change: (p: Paper) => void) => {
    const next = structuredClone(paper!);
    change(next);
    setPaper(next);
  };

  const checks = paper ? [...countWarnings(paper), ...paper.notes] : [];

  return (
    <main>
      <form className="panel" onSubmit={create}>
        <h1>Assignment Maker</h1>
        <p>Upload clear photos of your handwritten questions. You get the paper in the school format, as Word and PDF.</p>
        <label>
          Photos (up to 8)
          <input type="file" accept="image/*" multiple required onChange={(e) => setFiles([...(e.target.files ?? [])])} />
        </label>
        <label>
          School password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button disabled={busy}>{busy ? "Reading your photos…" : "Create paper"}</button>
        <p role="status" className="hint">{busy && "This can take a minute or two. Keep this page open."}</p>
        {error && <p role="alert" className="error">{error}</p>}
      </form>

      {paper && (
        <>
          <section className="panel">
            {checks.length > 0 && (
              <>
                <h2>Check before printing</h2>
                <ul>{checks.map((c, i) => <li key={i}>{c}</li>)}</ul>
              </>
            )}
            <p>Tap any text in the paper to correct it.</p>
            <div className="actions">
              <button onClick={() => downloadWord().catch(() => setError("The Word file could not be made. Please try again."))}>Download Word</button>
              <button onClick={() => print()}>Save as PDF</button>
            </div>
            <p className="hint">For PDF, choose “Save as PDF” as the printer in the window that opens.</p>
          </section>
          <Sheet paper={paper} edit={edit} />
        </>
      )}
    </main>
  );
}

function Sheet({ paper, edit }: { paper: Paper; edit: (change: (p: Paper) => void) => void }) {
  // The empty thead/tfoot repeat on every printed page as its top and bottom margin. Page margins are 0
  // so that the browser does not print the date and web address there.
  return (
    <table className="sheet" role="presentation">
      <thead><tr><td /></tr></thead>
      <tfoot><tr><td /></tr></tfoot>
      <tbody><tr><td>
        <header>
          <div>{SCHOOL}</div>
          <div>Class – <Edit label="Class" value={paper.className} onChange={(v) => edit((p) => { p.className = v; })} /></div>
          <div>Subject : <Edit label="Subject" value={paper.subject} onChange={(v) => edit((p) => { p.subject = v; })} /></div>
          <div className={paper.exam ? "" : "blank"}><Edit label="Exam" value={paper.exam} onChange={(v) => edit((p) => { p.exam = v; })} /></div>
          <div className={paper.assignmentNo ? "" : "blank"}>Assignment – <Edit label="Assignment number" value={paper.assignmentNo} onChange={(v) => edit((p) => { p.assignmentNo = v; })} /></div>
        </header>
        <div className="total">M.M.: {totalMarks(paper)}</div>
        {paper.sections.map((s, si) => (
          <section key={si}>
            <div className="row bold keep">
              <span>{si + 1}.</span>
              <span className="heading">
                <Edit label="Section title" value={s.title} onChange={(v) => edit((p) => { p.sections[si].title = v; })} />
                <span>(<Edit label="Marks" value={s.marks} onChange={(v) => edit((p) => { p.sections[si].marks = v; })} />)</span>
              </span>
            </div>
            {s.kind === "assertion" && (
              <>
                <div className="row keep"><span /><span>Choose the correct option:</span></div>
                {AR_OPTIONS.map((o, i) => <div className="row keep" key={i}><span>{"ABCD"[i]}.</span><span>{o}</span></div>)}
              </>
            )}
            {s.passage && (
              <div className="row"><span /><span className="passage">
                <Edit label="Passage" value={s.passage} onChange={(v) => edit((p) => { p.sections[si].passage = v; })} />
              </span></div>
            )}
            {s.kind === "case" && <div className="bold keep">Answer the following questions:</div>}
            {s.questions.map((q, qi) => (
              <div className="row question" key={qi}>
                <span className={isBold(s) ? "bold" : ""}>{questionLabel(s, qi)}</span>
                <div>
                  <div className={isBold(s) ? "bold" : ""}>
                    {s.kind === "assertion" && "Assertion (A): "}
                    <Edit label={`Question ${qi + 1}`} value={q.text} onChange={(v) => edit((p) => { p.sections[si].questions[qi].text = v; })} />
                  </div>
                  {s.kind === "assertion" && (
                    <div>Reason (R): <Edit label={`Reason ${qi + 1}`} value={q.reason} onChange={(v) => edit((p) => { p.sections[si].questions[qi].reason = v; })} /></div>
                  )}
                  {q.options.length > 0 && (
                    <div className={`options c${optionColumns(q.options)}`}>
                      {q.options.map((o, oi) => (
                        <span key={oi}>{optionLabel(s, oi)} <Edit label={`Option ${oi + 1}`} value={o} onChange={(v) => edit((p) => { p.sections[si].questions[qi].options[oi] = v; })} /></span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </section>
        ))}
      </td></tr></tbody>
    </table>
  );
}
