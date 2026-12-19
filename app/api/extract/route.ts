import { createHash, timingSafeEqual } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { Paper } from "../../../lib/paper.ts";

export const maxDuration = 300;

const PROMPT = `These photos show a teacher's question paper, usually handwritten in a notebook. Turn it into a structured paper that will be printed for students.

Photos may be out of order, and a photo can show the edge of a neighbouring page. Use question numbers to put everything in order, and transcribe each question once. Skip struck-out text.

Keep the teacher's wording, language and question order. Correct only spelling, grammar and punctuation. Use Unicode for symbols, such as H₂O, 23.5°, × and ÷.

Fields:
- className: in Roman numerals, e.g. "VII". subject: if it is not written, infer it from the questions. exam: e.g. "PT-2", or "" if not written. assignmentNo: e.g. "1", or "" if not written.
- section kind: "mcq", "assertion" (Assertion/Reason), "short", "long" (also for any other written-answer section), or "case" (a passage with questions).
- section title: "MCQs", "Assertion / Reason", "Short Questions / Answers", "Long Questions / Answers" or "Case study"; keep the teacher's own title for anything else.
- marks: as the teacher wrote it, without brackets, e.g. "10×1=10".
- passage: the case study text, otherwise "".
- question text: without its number. For assertion sections, text is the assertion and reason is the reason, both without the "A"/"R" label. Otherwise reason is "".
- options: without their labels; [] when there are none.

If a section has a heading but no questions, write suitable ones for that class and subject, matching the marks, on a topic the rest of the paper covers without giving away its answers. A case study gets a passage of about 100 words and 5 multiple-choice questions.

notes: short, plain-English points the teacher must check before printing. Name the section and question each time. Include:
- anything you wrote yourself because it was missing;
- words that were cut off or that you could not read with confidence;
- factual mistakes, and multiple-choice or assertion questions where no option is correct. Leave the question as the teacher wrote it and suggest a fix in the note;
- diagrams in the photos, which cannot be copied into the paper.
Do not list routine spelling corrections.

If the photos do not contain a question paper, return no sections and say so in notes.`;

const fail = (status: number, error: string) => Response.json({ error }, { status });
const hash = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const expected = process.env.APP_PASSWORD;
  if (!expected || !process.env.ANTHROPIC_API_KEY)
    return fail(500, "The tool is not set up yet: ANTHROPIC_API_KEY and APP_PASSWORD must be added in Vercel.");

  const form = await req.formData().catch(() => null);
  if (!form) return fail(400, "The upload did not arrive properly. Please try again.");
  if (!timingSafeEqual(hash(String(form.get("password") ?? "")), hash(expected)))
    return fail(401, "Wrong password.");

  const photos = form.getAll("photos").filter((f): f is File => f instanceof File && f.type === "image/jpeg");
  if (photos.length < 1 || photos.length > 8) return fail(400, "Please upload 1 to 8 photos.");

  try {
    const images = await Promise.all(photos.map(async (f) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: "image/jpeg" as const, data: Buffer.from(await f.arrayBuffer()).toString("base64") },
    })));
    const message = await new Anthropic().beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(Paper) },
      messages: [{ role: "user", content: [...images, { type: "text", text: PROMPT }] }],
    });
    if (message.stop_reason === "refusal") return fail(422, "These photos could not be processed. Please try different ones.");
    if (!message.parsed_output) return fail(502, "The paper could not be read fully. Try again with fewer photos.");
    return Response.json(message.parsed_output);
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.AuthenticationError) return fail(500, "The Claude API key is not valid. Check ANTHROPIC_API_KEY in Vercel.");
    if (e instanceof Anthropic.RateLimitError) return fail(429, "Too many requests right now. Please wait a minute and try again.");
    if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) return fail(500, "The Claude account has run out of credits.");
    return fail(502, "Reading the photos failed. Please try again.");
  }
}
