import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { readMessage, type ReadingT } from "@/lib/undertone.functions";
import { instantChecks, readTimeSeconds, scoreTier, streakDays } from "@/lib/instant-checks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Undertone — Hear your message the way they will" },
      { name: "description", content: "AI that simulates how a specific person will emotionally receive your message before you hit send." },
      { property: "og:title", content: "Undertone — Feel it before you send it" },
      { property: "og:description", content: "Simulate the recipient's inner reaction, spot misheard phrases, and get a rewrite that lands." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Form = { recipient: string; goal: string; message: string };
type HistoryItem = { at: number; form: Form; r: ReadingT; star?: boolean };
const TONES = ["Natural", "Warmer", "Firmer", "Shorter", "Professional", "Playful", "Romantic", "Diplomatic"];
const LANGS = ["Same as message", "English", "Hindi", "Hinglish", "Tamil", "Spanish", "French"];
const PERSONAS = ["My boss", "My mom", "My partner", "A client", "My ex", "My teacher", "A new friend", "My landlord"];
const EXAMPLES: (Form & { name: string })[] = [
  { name: "Deadline", recipient: "My manager, stressed about a deadline", goal: "Ask to push my deadline by 2 days", message: "Hey, I'm not going to make Friday. Need till Tuesday. Too much other stuff got dumped on me." },
  { name: "Friendship", recipient: "My best friend, who I cancelled on twice this month", goal: "Apologise and keep the friendship strong", message: "sorry can't make it tonight again lol, work is crazy. next time for sure" },
  { name: "Big news", recipient: "My dad, proud and old-fashioned", goal: "Tell him I'm quitting engineering to become a chef", message: "Dad I've decided to quit my job. I want to cook. I know you won't get it but it's my life." },
  { name: "Late invoice", recipient: "A client who is 30 days late paying", goal: "Get paid without losing the client", message: "Your payment is LATE. Pay the invoice today or I'm stopping all work!!!" },
  { name: "Breakup", recipient: "My partner of 2 years", goal: "End things kindly", message: "I think we should stop. It's not working and I'm done trying." },
  { name: "Roommate", recipient: "My roommate who never cleans", goal: "Get them to share chores", message: "k so the kitchen is disgusting again. whatever, I'll do it like always." },
];
const OPENERS = ["Hey, hope your day's going well — ", "I really appreciate you, so I want to be honest: ", "Quick one, no pressure: ", "Thank you for your patience. "];
const LOADING = ["Reading between the lines…", "Feeling their first reaction…", "Checking for hidden sting…", "Imagining their reply…", "Polishing a better version…"];
const TIPS = ["Lead with the relationship, then the request.", "One message, one ask.", "Questions invite; statements corner.", "If it would sound harsh out loud, it reads harsher in text.", "Name their feelings before yours.", "Sleep on anything written while angry."];
const LS = { h: "undertone-history", d: "undertone-draft" };

function Index() {
  const read = useServerFn(readMessage);
  const [form, setForm] = useState<Form>(EXAMPLES[0]!);
  const [res, setRes] = useState<ReadingT | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tone, setTone] = useState("Natural");
  const [language, setLanguage] = useState("Same as message");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyStars, setOnlyStars] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [undo, setUndo] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [big, setBig] = useState(false);
  const [tip] = useState(() => TIPS[new Date().getDate() % TIPS.length]!);
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem(LS.h) ?? "[]"));
      const d = localStorage.getItem(LS.d); if (d) setForm(JSON.parse(d));
      const hash = new URLSearchParams(window.location.hash.slice(1));
      if (hash.get("m")) setForm({ recipient: hash.get("r") ?? "", goal: hash.get("g") ?? "", message: hash.get("m") ?? "" });
    } catch { /* ignore */ }
  }, []);
  useEffect(() => { localStorage.setItem(LS.d, JSON.stringify(form)); }, [form]);
  useEffect(() => {
    if (!busy) return; setElapsed(0);
    const t = setInterval(() => setElapsed((e) => e + 1), 1000); return () => clearInterval(t);
  }, [busy]);
  function save(h: HistoryItem[]) { setHistory(h); localStorage.setItem(LS.h, JSON.stringify(h.slice(0, 30))); }

  const checks = useMemo(() => instantChecks(form.message), [form.message]);
  const words = form.message.trim().split(/\s+/).filter(Boolean).length;
  const stats = useMemo(() => {
    if (!history.length) return null;
    const avg = Math.round(history.reduce((s, h) => s + h.r.landing_score, 0) / history.length);
    const best = Math.max(...history.map((h) => h.r.rewrite_score - h.r.landing_score));
    const recent = history.slice(0, 5).reduce((s, h) => s + h.r.landing_score, 0) / Math.min(5, history.length);
    const older = history.slice(5, 10);
    const trend = older.length ? Math.round(recent - older.reduce((s, h) => s + h.r.landing_score, 0) / older.length) : 0;
    return { total: history.length, avg, best, streak: streakDays(history.map((h) => h.at)), trend, starred: history.filter((h) => h.star).length };
  }, [history]);
  const recents = [...new Set(history.map((h) => h.form.recipient))].slice(0, 5);
  const badges = [
    { on: history.length >= 1, label: "🌱 First reading" },
    { on: history.length >= 10, label: "📚 10 readings" },
    { on: history.some((h) => h.r.rewrite_score - h.r.landing_score >= 40), label: "🚀 +40 glow-up" },
    { on: history.some((h) => h.r.landing_score >= 85), label: "🎯 Nailed it first try" },
    { on: (stats?.streak ?? 0) >= 3, label: "🔥 3-day streak" },
  ];
  const shown = history.filter((h) => (!onlyStars || h.star) && (h.form.recipient + h.form.message + h.r.verdict).toLowerCase().includes(query.toLowerCase()));

  function voice() {
    const W = window as unknown as Record<string, unknown>;
    const SR = (W["SpeechRecognition"] ?? W["webkitSpeechRecognition"]) as (new () => any) | undefined;
    if (!SR) { setErr("Voice input isn't supported in this browser."); return; }
    if (listening) { recRef.current?.stop(); return; }
    const rec = new SR(); rec.interimResults = false;
    rec.onresult = (e: any) => setForm((f) => ({ ...f, message: (f.message ? f.message + " " : "") + e.results[0][0].transcript }));
    rec.onend = () => setListening(false);
    recRef.current = rec; setListening(true); rec.start();
  }

  async function go() {
    if (busy || !form.message.trim()) return;
    setBusy(true); setErr(""); setRes(null);
    try {
      const r = await read({ data: { ...form, tone, language } });
      setRes(r);
      save([{ at: Date.now(), form, r }, ...history]);
      if (r.rewrite_score >= 80) { setCelebrate(true); setTimeout(() => setCelebrate(false), 2500); }
    } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") go(); if (e.key === "Escape") setRes(null); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 md:px-10">
      {celebrate && <Confetti />}
      <header className="flex items-center justify-between">
        <span className="font-display text-3xl italic">Undertone</span>
        <span className="hidden text-xs uppercase tracking-[0.25em] text-muted-foreground sm:block">feel it before you send it</span>
      </header>

      <section className="mt-14 max-w-3xl animate-rise">
        <h1 className="font-display text-5xl leading-[1.05] md:text-7xl">
          You know what you <em className="text-primary">meant.</em><br />Do you know what they'll <em className="text-accent">hear?</em>
        </h1>
        <p className="mt-5 max-w-xl text-muted-foreground">
          Most fights, breakups and lost deals start with a message that landed wrong. Undertone steps inside the recipient's head and shows you their reaction — before it's too late.
        </p>
      </section>

      {stats && (
        <section className="mt-10">
          <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
            <Stat label="Messages tested" value={String(stats.total)} />
            <Stat label="Your average score" value={String(stats.avg)} />
            <Stat label="Best improvement" value={`+${stats.best}`} />
            <Stat label="Day streak" value={`🔥${stats.streak}`} />
            <Stat label="Recent trend" value={`${stats.trend >= 0 ? "▲" : "▼"}${Math.abs(stats.trend)}`} />
            <Stat label="Starred" value={`★${stats.starred}`} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {badges.map((b) => <span key={b.label} className={`rounded-full border px-3 py-1 ${b.on ? "border-primary text-foreground" : "opacity-40"}`}>{b.label}</span>)}
            <Spark values={history.slice(0, 15).reverse().map((h) => h.r.landing_score)} />
          </div>
        </section>
      )}

      <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="glass p-6">
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex.name} onClick={() => setForm(ex)} className="rounded-full border px-3 py-1 text-xs text-muted-foreground transition hover:border-primary hover:text-foreground">{ex.name}</button>
            ))}
            <button onClick={() => setForm(EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]!)} className="rounded-full border border-accent px-3 py-1 text-xs text-accent">🎲 Surprise me</button>
          </div>
          <Field label="Who's receiving it?" value={form.recipient} onChange={(v) => setForm({ ...form, recipient: v })} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PERSONAS.map((p) => <button key={p} onClick={() => setForm({ ...form, recipient: p })} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">{p}</button>)}
          </div>
          {recents.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">Recent: {recents.map((p) => <button key={p} onClick={() => setForm({ ...form, recipient: p })} className="underline-offset-2 hover:text-foreground hover:underline">{p}</button>)}</div>}
          <Field label="What do you want to happen?" value={form.goal} onChange={(v) => setForm({ ...form, goal: v })} />
          <label className="mt-5 block text-sm text-muted-foreground">Your message
            <textarea rows={6} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="mt-2 w-full resize-none rounded-lg border bg-muted/50 p-3 text-foreground outline-none focus:border-primary" />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {OPENERS.map((o) => <button key={o} onClick={() => setForm({ ...form, message: o + form.message })} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground">+ {o.trim()}</button>)}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{form.message.length} chars · {words} words · ~{readTimeSeconds(form.message)}s read</span>
            <div className="flex gap-2">
              {undo ? <button onClick={() => { setForm({ ...form, message: undo }); setUndo(""); }} className="rounded-full border px-3 py-1 hover:border-primary">↶ Undo</button>
                : <button onClick={() => { setUndo(form.message); setForm({ ...form, message: "" }); }} className="rounded-full border px-3 py-1 hover:border-danger">Clear</button>}
              <button onClick={() => { const u = `${location.origin}/#${new URLSearchParams({ r: form.recipient, g: form.goal, m: form.message })}`; navigator.clipboard.writeText(u); setErr("Share link copied — send it to a friend for a second opinion."); }} className="rounded-full border px-3 py-1 hover:border-primary">🔗 Share draft</button>
              <button onClick={voice} className={`rounded-full border px-3 py-1 transition hover:border-primary ${listening ? "border-danger text-danger" : ""}`}>{listening ? "● Listening… stop" : "🎙 Speak it"}</button>
            </div>
          </div>
          <div className="mt-4 rounded-lg border bg-muted/30 p-3">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Instant checks · {checks.filter((c) => c.ok).length}/{checks.length}</p>
            <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
              {checks.map((c) => <li key={c.id} className={c.ok ? "text-accent" : "text-danger"}>{c.ok ? "✓" : "✗"} {c.label}</li>)}
            </ul>
          </div>
          <Chips label="Rewrite tone" options={TONES} value={tone} onChange={setTone} />
          <Chips label="Rewrite language" options={LANGS} value={language} onChange={setLanguage} />
          <button onClick={go} disabled={busy || !form.message.trim()}
            className="mt-5 w-full rounded-lg bg-primary py-3 font-medium text-primary-foreground transition hover:brightness-110 disabled:opacity-50">
            {busy ? "Stepping into their head…" : "Feel how it lands"}
          </button>
          <p className="mt-2 text-center text-xs text-muted-foreground">Ctrl/⌘ + Enter to read · Esc to clear result</p>
          <p className="mt-3 rounded-lg border border-dashed p-2 text-center text-xs text-muted-foreground">💡 Tip of the day: {tip}</p>
          {err && <p className="mt-3 text-sm text-danger">{err}</p>}
        </div>

        <div className="glass min-h-[420px] p-6">
          {!res && !busy && <Empty />}
          {busy && <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-4 text-muted-foreground"><div className="h-14 w-14 rounded-full bg-primary animate-breathe" />{LOADING[elapsed % LOADING.length]}<span className="text-xs">{elapsed}s</span></div>}
          {res && <div className={big ? "text-lg" : ""}>
            <div className="mb-3 flex justify-end gap-3 text-xs text-muted-foreground">
              <button onClick={() => setBig(!big)} className="hover:text-foreground">{big ? "A−" : "A+"} Text size</button>
              <button onClick={go} className="hover:text-foreground">↻ Re-read</button>
              <button onClick={() => window.print()} className="hover:text-foreground">🖨 Print</button>
              <button onClick={() => setRes(null)} className="hover:text-foreground">✕ Close</button>
            </div>
            <Result r={res} form={form} onUse={(t) => setForm({ ...form, message: t })} />
          </div>}
        </div>
      </section>

      {history.length > 0 && (
        <section className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-3xl">Your past readings</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-full border bg-muted/50 px-3 py-1 outline-none focus:border-primary" />
              <button onClick={() => setOnlyStars(!onlyStars)} className={`rounded-full border px-3 py-1 ${onlyStars ? "border-primary text-primary" : "text-muted-foreground"}`}>★ Starred</button>
              <button onClick={() => download("undertone-history.json", JSON.stringify(history, null, 2))} className="rounded-full border px-3 py-1 text-muted-foreground hover:text-foreground">Export</button>
              <label className="cursor-pointer rounded-full border px-3 py-1 text-muted-foreground hover:text-foreground">Import
                <input type="file" accept=".json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const items = JSON.parse(await f.text()) as HistoryItem[]; const ids = new Set(history.map((h) => h.at)); save([...items.filter((i) => !ids.has(i.at)), ...history].sort((a, b) => b.at - a.at)); } catch { setErr("That file isn't an Undertone export."); } }} />
              </label>
              <button onClick={() => download("undertone-history.csv", "date,recipient,score,rewrite_score,verdict\n" + history.map((h) => [new Date(h.at).toISOString(), h.form.recipient, h.r.landing_score, h.r.rewrite_score, h.r.verdict].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n"))} className="rounded-full border px-3 py-1 text-muted-foreground hover:text-foreground">CSV</button>
              <button onClick={() => save([])} className="rounded-full border px-3 py-1 text-muted-foreground hover:text-danger">Clear all</button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {shown.slice(0, 12).map((h) => (
              <div key={h.at} className="glass p-4 transition hover:border-primary">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{new Date(h.at).toLocaleString()}</span>
                  <span className="flex gap-2">
                    <button aria-label="Star" onClick={() => save(history.map((x) => x.at === h.at ? { ...x, star: !x.star } : x))} className={h.star ? "text-primary" : ""}>★</button>
                    <button aria-label="Delete" onClick={() => save(history.filter((x) => x.at !== h.at))} className="hover:text-danger">✕</button>
                  </span>
                </div>
                <button onClick={() => { setForm(h.form); setRes(h.r); window.scrollTo({ top: 500, behavior: "smooth" }); }} className="mt-2 block w-full text-left">
                  <p className="font-display text-xl">{h.r.emoji} {h.r.verdict}</p>
                  <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{h.form.recipient}</p>
                  <p className="mt-1 text-xs"><span className="text-danger">{h.r.landing_score}</span> → <span className="text-accent">{h.r.rewrite_score}</span></p>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      <footer className="mt-16 pb-6 text-center text-xs text-muted-foreground">Undertone simulates — it doesn't read minds. You still know them best.</footer>
    </main>
  );
}

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; a.click();
}

function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 28 }).map((_, i) => (
        <span key={i} className="absolute top-0 text-2xl animate-fall" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.12}s` }}>{["✨", "💛", "🎉", "🌿"][i % 4]}</span>
      ))}
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 120},${30 - (v / 100) * 30}`).join(" ");
  return <span className="ml-auto flex items-center gap-2 text-muted-foreground">Score trend <svg width="120" height="30" className="text-primary"><polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" /></svg></span>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="glass p-4 text-center"><p className="font-display text-3xl text-primary">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>;
}

function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="mt-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} onClick={() => onChange(o)} className={`rounded-full border px-3 py-1 text-xs transition ${o === value ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:border-primary"}`}>{o}</button>
        ))}
      </div>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-5 block text-sm text-muted-foreground">{label}
      <input value={value} onChange={(e) => onChange(e.target.value)} className="mt-2 w-full rounded-lg border bg-muted/50 p-3 text-foreground outline-none focus:border-primary" />
    </label>
  );
}

function Empty() {
  return (
    <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center text-muted-foreground">
      <p className="font-display text-3xl italic text-foreground">Their side of the screen.</p>
      <p className="mt-2 max-w-xs text-sm">Pick an example or write your own, then see exactly how it feels to receive.</p>
    </div>
  );
}

function highlight(msg: string, flags: ReadingT["flags"]) {
  if (!flags.length) return msg;
  const re = new RegExp(`(${flags.map((f) => f.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return msg.split(re).map((part, i) => {
    const f = flags.find((x) => x.phrase === part);
    return f ? <mark key={i} title={f.heard_as} className="rounded bg-danger/25 px-0.5 text-foreground underline decoration-danger decoration-wavy">{part}</mark> : part;
  });
}

function Meter({ label, v, invert }: { label: string; v: number; invert?: boolean }) {
  const good = invert ? v < 40 : v >= 60;
  return (
    <div className="rounded-lg border bg-muted/30 p-3 text-center">
      <p className={`font-display text-2xl ${good ? "text-accent" : "text-danger"}`}>{Math.round(v)}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Result({ r, form, onUse }: { r: ReadingT; form: Form; onUse: (t: string) => void }) {
  const msg = form.message;
  const [copied, setCopied] = useState("");
  const [tab, setTab] = useState<"rewrite" | "compare">("rewrite");
  const copy = (t: string, k: string) => { navigator.clipboard.writeText(t); setCopied(k); setTimeout(() => setCopied(""), 1500); };
  const report = `Undertone reading — ${r.landing_score}/100: ${r.verdict}\nTo: ${form.recipient}\n\nThey'd think: "${r.inner_monologue}"\nSubtext: ${r.subtext}\n\nBetter version (${r.rewrite_score}/100):\n${r.rewrite}\n\nDeliver: ${r.timing_tip}\nFollow-up: ${r.follow_up}`;
  const speak = () => { const u = new SpeechSynthesisUtterance(r.inner_monologue); speechSynthesis.cancel(); speechSynthesis.speak(u); };
  const good = r.landing_score >= 60;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-5 animate-rise">
        <div className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 font-display text-3xl ${good ? "border-accent text-accent" : "border-danger text-danger"}`}>{r.landing_score}</div>
        <div><p className="text-xs uppercase tracking-widest text-muted-foreground">How it lands · {scoreTier(r.landing_score)}</p><p className="font-display text-3xl">{r.emoji} {r.verdict}</p></div>
      </div>
      <div className="grid grid-cols-4 gap-2 animate-rise">
        <Meter label="Clarity" v={r.clarity} /><Meter label="Warmth" v={r.warmth} /><Meter label="Respect" v={r.respect} /><Meter label="Misread risk" v={r.misread_risk} invert />
      </div>
      <div className="animate-rise" style={{ animationDelay: ".1s" }}>
        <div className="flex items-center justify-between"><p className="text-xs uppercase tracking-widest text-muted-foreground">Inside their head</p><button onClick={speak} className="text-xs text-muted-foreground hover:text-foreground">🔊 Hear it</button></div>
        <blockquote className="mt-2 border-l-2 border-primary pl-4 font-display text-xl italic leading-snug">“{r.inner_monologue}”</blockquote>
        <p className="mt-3 text-sm"><span className="text-muted-foreground">Between the lines:</span> {r.subtext}</p>
      </div>
      <div className="space-y-2 animate-rise" style={{ animationDelay: ".2s" }}>
        {r.emotions.map((e) => (
          <div key={e.name} className="flex items-center gap-3 text-sm">
            <span className="w-28 capitalize text-muted-foreground">{e.name}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, e.intensity)}%` }} /></div>
          </div>
        ))}
      </div>
      {r.flags.length > 0 && (
        <div className="animate-rise" style={{ animationDelay: ".3s" }}>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">What they actually hear</p>
          <p className="mt-2 leading-relaxed">{highlight(msg, r.flags)}</p>
          <ul className="mt-3 space-y-1 text-sm">{r.flags.map((f) => <li key={f.phrase}><span className="text-danger">"{f.phrase}"</span> <span className="text-muted-foreground">→ {f.heard_as}</span></li>)}</ul>
        </div>
      )}
      <div className="rounded-lg border border-accent/40 bg-accent/10 p-4 animate-rise" style={{ animationDelay: ".4s" }}>
        <div className="flex items-center justify-between">
          <div className="flex gap-3 text-xs uppercase tracking-widest">
            <button onClick={() => setTab("rewrite")} className={tab === "rewrite" ? "text-accent" : "text-muted-foreground"}>Send this instead</button>
            <button onClick={() => setTab("compare")} className={tab === "compare" ? "text-accent" : "text-muted-foreground"}>Compare</button>
          </div>
          <div className="flex gap-3 text-xs text-muted-foreground"><button onClick={() => onUse(r.rewrite)} className="hover:text-foreground">Use & re-test</button><button onClick={() => copy(r.rewrite, "r")} className="hover:text-foreground">{copied === "r" ? "Copied!" : "Copy"}</button></div>
        </div>
        {tab === "rewrite" ? <p className="mt-2 whitespace-pre-wrap">{r.rewrite}</p> : (
          <div className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
            <div><p className="text-xs text-danger">Before · {r.landing_score}</p><p className="mt-1 text-muted-foreground">{msg}</p></div>
            <div><p className="text-xs text-accent">After · {r.rewrite_score}</p><p className="mt-1">{r.rewrite}</p></div>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">{r.why}</p>
        <div className="mt-3 flex items-center gap-2 text-xs"><span className="text-danger">{r.landing_score}</span><div className="h-1.5 flex-1 rounded-full bg-muted"><div className="h-full rounded-full bg-accent" style={{ width: `${r.rewrite_score}%` }} /></div><span className="text-accent">{r.rewrite_score}</span></div>
      </div>
      {r.alternatives.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {r.alternatives.map((a) => (
            <div key={a.label} className="rounded-lg border bg-muted/30 p-4">
              <div className="flex justify-between text-xs"><span className="uppercase tracking-widest text-primary">{a.label}</span><button onClick={() => copy(a.text, a.label)} className="text-muted-foreground hover:text-foreground">{copied === a.label ? "Copied!" : "Copy"}</button></div>
              <p className="mt-2 text-sm">{a.text}</p>
            </div>
          ))}
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <Card title="Their likely reply"><p className="rounded-2xl rounded-bl-sm bg-muted px-3 py-2">{r.likely_reply}</p><button onClick={() => copy(r.likely_reply, "lr")} className="mt-2 text-xs text-muted-foreground hover:text-foreground">{copied === "lr" ? "Copied!" : "Copy"}</button></Card>
        <Card title="Follow-up to send"><p>{r.follow_up}</p><button onClick={() => onUse(r.follow_up)} className="mt-2 text-xs text-muted-foreground hover:text-foreground">Test this follow-up</button></Card>
        <Card title="Best way to deliver">{r.timing_tip}</Card>
        <Card title="Never say this">{r.avoid}</Card>
        <Card title="Long-term effect">{r.long_term}</Card>
        {r.cultural_note && r.cultural_note !== "None" && <Card title="Cultural nuance">{r.cultural_note}</Card>}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <button onClick={() => copy(report, "all")} className="rounded-lg border py-2 text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">{copied === "all" ? "Copied!" : "Copy report"}</button>
        <button onClick={() => download("undertone-report.txt", report)} className="rounded-lg border py-2 text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">Download</button>
        <a href={`mailto:?subject=${encodeURIComponent("A quick note")}&body=${encodeURIComponent(r.rewrite)}`} className="rounded-lg border py-2 text-center text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">Send via email</a>
        <a href={`https://t.me/share/url?url=&text=${encodeURIComponent(r.rewrite)}`} target="_blank" rel="noreferrer" className="rounded-lg border py-2 text-center text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">Send via Telegram</a>
        <a href={`sms:?&body=${encodeURIComponent(r.rewrite)}`} className="rounded-lg border py-2 text-center text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">Send as SMS</a>
        <a href={`https://wa.me/?text=${encodeURIComponent(r.rewrite)}`} target="_blank" rel="noreferrer" className="rounded-lg border py-2 text-center text-sm text-muted-foreground transition hover:border-primary hover:text-foreground">Send via WhatsApp</a>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-lg border bg-muted/40 p-4"><p className="text-xs uppercase tracking-widest text-muted-foreground">{title}</p><div className="mt-2 text-sm">{children}</div></div>;
}
