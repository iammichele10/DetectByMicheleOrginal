// SECURITY: Server-only -- uses GEMINI_API_KEY, never import from client/route files.
const MODEL = "gemini-3.6-flash";

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
};

// Newer Gemini models can return multiple response parts (e.g. reasoning/thought
// parts alongside the final answer) -- join every text part instead of assuming
// the answer is always parts[0].
function extractText(json: GeminiResponse): string {
  const blockReason = json.promptFeedback?.blockReason;
  if (blockReason) throw new Error(`AI declined to respond (${blockReason}). Try different text.`);

  const candidate = json.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const text = parts
    .map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) throw new Error("The AI returned an empty response. Please try again.");
  return text;
}

async function callGemini(
  systemPrompt: string,
  userPrompt: string,
  opts: { json: boolean },
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("AI is not configured on the server.");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        ...(opts.json ? { generationConfig: { responseMimeType: "application/json" } } : {}),
      }),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    if (response.status === 429) throw new Error("AI is busy right now. Please try again in a moment.");
    throw new Error(`AI request failed: ${body.slice(0, 200)}`);
  }

  const json = (await response.json()) as GeminiResponse;
  return extractText(json);
}

export async function callGeminiJson(systemPrompt: string, userPrompt: string): Promise<string> {
  return callGemini(systemPrompt, userPrompt, { json: true });
}

export async function callGeminiText(systemPrompt: string, userPrompt: string): Promise<string> {
  return callGemini(systemPrompt, userPrompt, { json: false });
}
