import "server-only";
import { markedThoughts, resolveCitations, type CitableSource } from "@/lib/citations";
import { askAi, gospelBuddyPrompts, teachingRules, type ChatMessage } from "./ai";
import { ministryTeachings } from "./teachings";

// Vercel stops the request after 60 seconds.
const REQUEST_MS = 57_000;
const CHECK_MS = 9_000;

const checkRules = `You check the references in an answer to a QUESTION. Each numbered item has a THOUGHT from an answer and what its SOURCE says. An item passes only if the SOURCE itself says that thought, in the same or other words. A confession passes if it says the thought of the SOURCE in the first person. It fails if the THOUGHT adds a claim the SOURCE does not make, is a general truth or a prayer that only touches the same subject, or uses the SOURCE for a different subject. If the SOURCE is only a title, the item passes only when the THOUGHT suggests listening to it and says nothing about its content. A THOUGHT that only suggests a SOURCE for listening or reading fails if the SOURCE is not about the subject of the QUESTION.
Reply with the numbers of the items that pass, separated by commas, or with NONE. Write nothing else.`;

/** Answers from the Bible and the ministry's teachings, and names a teaching only where it says what the answer says. */
export async function askGospelBuddy(mode: string, messages: ChatMessage[]) {
  const started = Date.now();
  const prompt = Object.hasOwn(gospelBuddyPrompts, mode) ? gospelBuddyPrompts[mode] : gospelBuddyPrompts.questions;
  const { text, citable } = await ministryTeachings(messages.filter((m) => m.role === "user").map((m) => m.content).join(" "));
  const answer = await askAi(`${prompt}\n\n${teachingRules}\n\nTHE TEACHINGS\n\n${text}`, messages, { maxTokens: 8192, tryMs: 20_000 });
  const supported = await checkMarks(messages.at(-1)!.content, answer, citable, REQUEST_MS - (Date.now() - started));
  const { text: response, sources } = resolveCitations(answer, citable, supported);
  return { response, sources };
}

async function checkMarks(question: string, answer: string, citable: Map<string, CitableSource>, timeLeft: number) {
  const thoughts = markedThoughts(answer, citable);
  // Without a check the marks stay: they still lead to the teaching the answer was built on.
  if (!thoughts.length || timeLeft < 3000) return undefined;
  try {
    const items = thoughts.map(({ thought, says }, i) => `${i + 1}. THOUGHT: ${thought}\nSOURCE: ${says}`).join("\n\n");
    const passed = await askAi(checkRules, [{ role: "user", content: `QUESTION: ${question}\n\n${items}` }], { maxTokens: 1024, temperature: 0, timeMs: Math.min(timeLeft, CHECK_MS) });
    const numbers = new Set(passed.match(/\d+/g)?.map(Number));
    return thoughts.map((_, i) => numbers.has(i + 1));
  } catch (error) {
    console.error("GospelBuddy could not check its references", error);
    return undefined;
  }
}
