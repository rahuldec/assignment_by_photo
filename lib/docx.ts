import { AlignmentType, Document, Packer, Paragraph, TabStopType, TextRun } from "docx";
import {
  AR_OPTIONS, SCHOOL, isBold, optionColumns, optionLabel, questionLabel, totalMarks, type Paper,
} from "./paper.ts";

const inch = (n: number) => Math.round(n * 1440);

type Style = { bold?: boolean; tabs?: number[]; indent?: number; hang?: boolean; keep?: boolean; align?: "center" | "right" | "both" };

function line(text: string, { bold, tabs = [0.5], indent = 0.5, hang = true, keep, align }: Style = {}) {
  return new Paragraph({
    children: [new TextRun({ text, bold })],
    keepNext: keep,
    alignment: align && AlignmentType[align === "center" ? "CENTER" : align === "right" ? "RIGHT" : "JUSTIFIED"],
    spacing: { line: 360 },
    indent: { left: inch(indent), hanging: hang ? inch(indent) : 0 },
    tabStops: tabs.map((t) => ({ position: inch(t), type: t > 6 ? TabStopType.RIGHT : TabStopType.LEFT })),
  });
}

export function buildDocx(p: Paper) {
  const header = [SCHOOL, `Class – ${p.className}`, `Subject : ${p.subject}`, p.exam, p.assignmentNo && `Assignment – ${p.assignmentNo}`];
  const body = header.filter(Boolean).map(
    (text) => new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text, bold: true, font: "Times New Roman", size: 24 })],
    }),
  );
  body.push(line(`M.M.: ${totalMarks(p)}`, { bold: true, indent: 0, align: "right" }));

  p.sections.forEach((s, si) => {
    body.push(line(`${si + 1}.\t${s.title}\t(${s.marks})`, { bold: true, tabs: [0.5, 6.27], keep: true }));
    if (s.kind === "assertion") {
      body.push(line("Choose the correct option:", { hang: false, keep: true }));
      AR_OPTIONS.forEach((o, i) => body.push(line(`${"ABCD"[i]}.\t${o}`, { keep: true })));
    }
    if (s.passage) body.push(line(s.passage, { hang: false, align: "both" }));
    if (s.kind === "case") body.push(line("Answer the following questions:", { bold: true, indent: 0, keep: true }));
    s.questions.forEach((q, qi) => {
      const ar = s.kind === "assertion";
      body.push(line(`${questionLabel(s, qi)}\t${ar ? "Assertion (A): " : ""}${q.text}`, {
        bold: isBold(s), keep: ar || q.options.length > 0,
      }));
      if (ar) body.push(line(`Reason (R): ${q.reason}`, { hang: false }));
      const cols = optionColumns(q.options);
      const labelled = q.options.map((o, i) => `${optionLabel(s, i)} ${o}`);
      for (let i = 0; i < labelled.length; i += cols)
        body.push(line(labelled.slice(i, i + cols).join("\t"), {
          hang: false, tabs: cols === 4 ? [2, 3.5, 5] : [3.25], keep: i + cols < labelled.length,
        }));
    });
  });

  return new Document({
    styles: { default: { document: { run: { font: "Cambria", size: 26 } } } },
    sections: [{
      properties: { page: { size: { width: inch(8.27), height: inch(11.69) }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children: body,
    }],
  });
}

export const docxBlob = (p: Paper) => Packer.toBlob(buildDocx(p));
