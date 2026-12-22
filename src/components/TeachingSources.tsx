import { ArrowUpRight, BookOpen, Headphones, Play } from "lucide-react";
import { clock, momentUrl, type TeachingKind, type TeachingSource } from "@/lib/teachings";

const ACTION: Record<TeachingKind, string> = {
  message: "Open the message",
  telegram: "Open on Telegram",
  article: "Read the article",
  vision: "Open the vision page",
};
/** More would bury the answer. The marks inside it still lead to the others. */
const MAX_MOMENTS = 4;
const focus = "focus-visible:outline focus-visible:outline-4 focus-visible:outline-primary";

/** The YBFI teachings an answer draws from, each with a link to it and to the moments used. */
export const TeachingSources = ({ sources }: { sources?: TeachingSource[] }) => {
  if (!sources?.length) return null;
  return (
    <section className="mt-5 border-t-2 border-foreground pt-4">
      <h3 className="text-lg font-extrabold">From YBFI teachings</h3>
      <ul className="mt-3 space-y-2">
        {sources.map((source) => {
          const Icon = source.kind === "message" || source.kind === "telegram" ? Headphones : BookOpen;
          return (
            <li key={source.n} className="rounded-2xl bg-background p-3">
              <a href={source.url} target="_blank" rel="noopener noreferrer" className={`group flex items-center gap-3 rounded-xl ${focus}`}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-flame text-sm font-bold text-flame-foreground">
                  {source.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-snug group-hover:text-primary">{source.title}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {[source.speaker, ACTION[source.kind]].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <ArrowUpRight className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:rotate-45" aria-hidden="true" />
              </a>
              {source.moments.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2 pl-10">
                  {source.moments.slice(0, MAX_MOMENTS).map((at) => (
                    <li key={at}>
                      <a
                        href={momentUrl(source, at)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Listen to ${source.title} from ${clock(at)}`}
                        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full bg-sky px-4 text-sm font-bold text-sky-foreground hover:opacity-80 ${focus}`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        {clock(at)}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
