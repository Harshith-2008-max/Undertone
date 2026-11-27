export type Check = { id: string; label: string; ok: boolean };

export function instantChecks(msg: string): Check[] {
  const t = msg.trim();
  const words = t.split(/\s+/).filter(Boolean);
  const capsWords = words.filter((w) => w.length > 2 && /[A-Z]/.test(w) && w === w.toUpperCase());
  return [
    { id: "caps", label: "No shouting in ALL CAPS", ok: capsWords.length === 0 },
    { id: "bang", label: "Calm punctuation (≤2 !)", ok: (t.match(/!/g) ?? []).length <= 2 },
    { id: "greet", label: "Opens with a greeting", ok: /^(hi|hey|hello|dear|good (morning|evening|afternoon)|namaste)\b/i.test(t) },
    { id: "sorry", label: "Not over-apologising", ok: (t.match(/\bsorry\b/gi) ?? []).length <= 1 },
    { id: "length", label: "Easy to read (under 120 words)", ok: words.length <= 120 },
    { id: "lol", label: "No dismissive 'lol' / 'k' / 'whatever'", ok: !/\b(lol|k|whatever|fine\.)\b/i.test(t) },
    { id: "absolute", label: "No blaming 'you always / you never'", ok: !/\byou (always|never)\b/i.test(t) },
    { id: "thanks", label: "Shows appreciation (thanks / appreciate)", ok: /\b(thanks|thank you|appreciate|grateful)\b/i.test(t) },
    { id: "hedge", label: "Not too many 'just' / 'maybe'", ok: (t.match(/\b(just|maybe|kinda|sort of)\b/gi) ?? []).length <= 2 },
    { id: "ellipsis", label: "No passive-aggressive '...'", ok: !/\.\.\.|…/.test(t) },
    { id: "ask", label: "Ends with a clear ask or question", ok: /\?\s*$/.test(t) || /\b(can you|could you|would you|let me know|please)\b/i.test(t) },
    { id: "sms", label: "Fits one text (≤160 chars)", ok: t.length <= 160 },
  ];
}

export function readTimeSeconds(msg: string): number {
  const n = msg.trim().split(/\s+/).filter(Boolean).length;
  return n === 0 ? 0 : Math.max(1, Math.round((n / 230) * 60));
}

export function scoreTier(n: number): string {
  if (n >= 85) return "Lands beautifully";
  if (n >= 65) return "Good to send";
  if (n >= 40) return "Risky";
  return "Disaster zone";
}

export function streakDays(times: number[]): number {
  const days = new Set(times.map((t) => new Date(t).toDateString()));
  let n = 0; const d = new Date();
  while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
