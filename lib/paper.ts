import { z } from "zod";

export const Paper = z.object({
  className: z.string(),
  subject: z.string(),
  exam: z.string(),
  assignmentNo: z.string(),
  sections: z.array(
    z.object({
      kind: z.enum(["mcq", "assertion", "short", "long", "case"]),
      title: z.string(),
      marks: z.string(),
      passage: z.string(),
      questions: z.array(
        z.object({ text: z.string(), reason: z.string(), options: z.array(z.string()) }),
      ),
    }),
  ),
  notes: z.array(z.string()),
});
export type Paper = z.infer<typeof Paper>;
export type Section = Paper["sections"][number];

export const SCHOOL = "B.R. International Public School, Kurukshetra";

export const AR_OPTIONS = [
  "Both A and R are true, and R is the correct explanation of A.",
  "Both A and R are true, but R is not the correct explanation of A.",
  "A is true, but R is false.",
  "A is false, but R is true.",
];

const letter = (i: number) => String.fromCharCode(65 + i);

export const questionLabel = (s: Section, i: number) => (s.kind === "short" ? letter(i) : i + 1) + ".";
export const optionLabel = (s: Section, i: number) =>
  s.kind === "case" ? `${letter(i).toLowerCase()})` : `${letter(i)}.`;
export const isBold = (s: Section) => s.kind === "mcq" || s.kind === "case";

/** Options per line, so that the longest one still fits its column. */
export function optionColumns(options: string[]) {
  const longest = Math.max(0, ...options.map((o) => o.length));
  return longest <= 13 ? 4 : longest <= 27 ? 2 : 1;
}

/** "10×1=10" -> 10, "5" -> 5 */
export const sectionMarks = (s: Section) => Number(s.marks.match(/(\d+)\D*$/)?.[1] ?? 0);
export const totalMarks = (p: Paper) => p.sections.reduce((sum, s) => sum + sectionMarks(s), 0);

/** Mistakes that can be found by counting, without trusting the model. */
export function countWarnings(p: Paper) {
  return p.sections.flatMap((s) => {
    const m = s.marks.match(/(\d+)\s*[×x*]\s*(\d+)\s*=\s*(\d+)/i);
    if (!m) return sectionMarks(s) ? [] : [`"${s.title}" has no marks.`];
    const [count, each, total] = m.slice(1).map(Number);
    const out: string[] = [];
    if (count !== s.questions.length)
      out.push(`"${s.title}" says ${count} questions, but the paper has ${s.questions.length}.`);
    if (count * each !== total) out.push(`"${s.title}": ${count}×${each} is not ${total}.`);
    return out;
  });
}

export const fileName = (p: Paper) =>
  ["Class", p.className, p.subject, p.exam, p.assignmentNo && `Assignment-${p.assignmentNo}`]
    .filter(Boolean)
    .join(" ")
    .replace(/[\\/:*?"<>|]/g, "-");
