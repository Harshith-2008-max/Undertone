import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Reading = z.object({
  verdict: z.string(),
  landing_score: z.number(),
  inner_monologue: z.string(),
  emotions: z.array(z.object({ name: z.string(), intensity: z.number() })),
  flags: z.array(z.object({ phrase: z.string(), heard_as: z.string() })),
  rewrite: z.string(),
  rewrite_score: z.number(),
  likely_reply: z.string(),
  timing_tip: z.string(),
  emoji: z.string(),
  subtext: z.string(),
  clarity: z.number(),
  warmth: z.number(),
  respect: z.number(),
  misread_risk: z.number(),
  cultural_note: z.string(),
  alternatives: z.array(z.object({ label: z.string(), text: z.string() })),
  avoid: z.string(),
  follow_up: z.string(),
  long_term: z.string(),
  why: z.string(),
});
export type ReadingT = z.infer<typeof Reading>;

export const readMessage = createServerFn({ method: "POST" })
  .inputValidator((d: { message: string; recipient: string; goal: string; tone?: string; language?: string }) => ({
    message: String(d.message).slice(0, 3000),
    recipient: String(d.recipient).slice(0, 300),
    goal: String(d.goal).slice(0, 300),
    tone: String(d.tone ?? "Natural").slice(0, 40),
    language: String(d.language ?? "same as the message").slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText, Output, NoObjectGeneratedError } = await import("ai");
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("AI is not configured.");
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey: key,
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    const result = streamText({
      model: provider.responses("openai/gpt-6.1-sol"),
      system:
        "You are Undertone, an expert in human psychology and communication. You simulate, with deep empathy and realism, exactly how a specific person will emotionally receive a message BEFORE it is sent. " +
        "landing_score: 0-100 how well it achieves the sender's goal. inner_monologue: 2-4 sentences in first person as the recipient, raw and realistic, what they think reading it. " +
        "emotions: 3-5 emotions the recipient feels, intensity 0-100. flags: up to 4 exact verbatim phrases from the message that will be misheard, with how they're heard. " +
        "rewrite: the same message rewritten to land well, keeping the sender's voice and length. rewrite_score: 0-100 how well the rewrite would land. likely_reply: the realistic reply the recipient would send to the ORIGINAL message, in their voice. timing_tip: one sentence on when/how (text, call, in person) to deliver it. why: one sentence on the key change. emoji: one emoji of the recipient's face reading it. subtext: the hidden message they read between the lines. clarity, warmth, respect, misread_risk: 0-100. cultural_note: one sentence on cultural/generational nuance or 'None'. alternatives: exactly 2 other versions with short labels (e.g. 'Bold', 'Gentle'). avoid: one thing never to say to this person here. follow_up: a message to send if they don't reply in a day. long_term: one sentence on how this affects the relationship long term. verdict: a punchy 3-6 word summary.",
      prompt: `Recipient: ${data.recipient}\nSender's goal: ${data.goal}\nRewrite tone: ${data.tone}\nRewrite language: ${data.language}\nMessage:\n"""${data.message}"""`,
      output: Output.object({ schema: Reading }),
      providerOptions: { openai: { store: false, forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", include: ["reasoning.encrypted_content"] } },
    });
    try {
      const out = await result.output;
      return {
        ...out,
        landing_score: Math.max(0, Math.min(100, Math.round(out.landing_score))),
        rewrite_score: Math.max(0, Math.min(100, Math.round(out.rewrite_score))),
        emotions: out.emotions.slice(0, 5),
        alternatives: out.alternatives.slice(0, 2),
        flags: out.flags.filter((f) => data.message.includes(f.phrase)).slice(0, 4),
      };
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e)) throw new Error("Couldn't read that one — try again.");
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("402")) throw new Error("AI credits are used up.");
      if (msg.includes("429")) throw new Error("Too many requests — wait a moment.");
      throw new Error("Something went wrong reading your message.");
    }
  });
