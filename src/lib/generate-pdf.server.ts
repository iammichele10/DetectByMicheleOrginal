import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const PAGE_WIDTH = 612; // US Letter
const PAGE_HEIGHT = 792;
const MARGIN = 56;
const FONT_SIZE = 11;
const LINE_HEIGHT = FONT_SIZE * 1.45;

// pdf-lib's built-in fonts only support WinAnsi encoding -- replace common
// "smart" punctuation the AI tends to output so drawText doesn't throw.
function sanitizeForPdf(input: string): string {
  if (typeof input !== "string" || !input) {
    throw new Error("No text was available to build the PDF.");
  }
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x00-\xFF]/g, ""); // drop anything else outside WinAnsi range
}

export async function textToPdfBase64(bodyText: string): Promise<string> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const maxWidth = PAGE_WIDTH - MARGIN * 2;

  function wrap(paragraph: string): string[] {
    const words = paragraph.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(test, FONT_SIZE) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  const cleanBody = sanitizeForPdf(bodyText);
  const paragraphs = cleanBody.split(/\n+/);
  const allLines: string[] = [];
  for (const p of paragraphs) {
    allLines.push(...wrap(p));
    allLines.push("");
  }

  let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  for (const line of allLines) {
    if (y < MARGIN) {
      page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
    if (line) {
      page.drawText(line, { x: MARGIN, y, size: FONT_SIZE, font, color: rgb(0, 0, 0) });
    }
    y -= LINE_HEIGHT;
  }

  const bytes = await doc.save();
  return Buffer.from(bytes).toString("base64");
}
