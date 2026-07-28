// Server-only document text extraction (PDF, DOCX, PPTX, TXT).
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import JSZip from "jszip";

export async function extractTextFromFile(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
): Promise<string> {
  const lower = fileName.toLowerCase();
  const isPdf = mimeType === "application/pdf" || lower.endsWith(".pdf");
  const isDocx =
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx");
  const isPptx =
    mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    lower.endsWith(".pptx");
  const isText =
    mimeType.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md");

  if (isPdf) {
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text ?? "");
  }
  if (isDocx) {
    // mammoth expects a Node Buffer; convert Uint8Array safely.
    const buf = Buffer.from(bytes);
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return value;
  }
  if (isPptx) {
    const zip = await JSZip.loadAsync(bytes);
    const slideFiles = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
    slideFiles.sort();
    const parts: string[] = [];
    for (const name of slideFiles) {
      const xml = await zip.files[name].async("string");
      // grab all <a:t>...</a:t> text runs
      const matches = xml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) ?? [];
      const text = matches
        .map((m) => m.replace(/<[^>]+>/g, ""))
        .join(" ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
      parts.push(text);
    }
    return parts.join("\n\n");
  }
  if (isText) {
    return new TextDecoder().decode(bytes);
  }
  throw new Error(`Unsupported file type: ${mimeType || fileName}`);
}