"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { Captions } from "@/components/media/Captions";
import { Duty } from "@/components/media/Duty";
import { FilmMaker } from "@/components/media/FilmMaker";
import { Library } from "@/components/media/Library";
import { Planner } from "@/components/media/Planner";
import { Studio } from "@/components/media/Studio";
import { PageHeading } from "@/components/site/PageHeading";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { cn } from "@/lib/utils";

const TOOLS = [
  { key: "plan", label: "Planner", Tool: Planner },
  { key: "duty", label: "Duty", Tool: Duty },
  { key: "studio", label: "Design studio", Tool: Studio },
  { key: "video", label: "Video maker", Tool: FilmMaker },
  { key: "captions", label: "Captions", Tool: Captions },
  { key: "files", label: "Files and brand", Tool: Library },
] as const;

/** The media team's workspace. The open tool is kept in the address, so it can be shared and survives a reload. */
const Media = () => {
  const reducedMotion = useCalmMotion();
  const tabs = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState<string>("plan");
  const { key, label, Tool } = TOOLS.find((tool) => tool.key === open) ?? TOOLS[0];

  useEffect(() => {
    const read = () => setOpen(window.location.hash.slice(1) || "plan");
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  // On a phone the later tools sit off the edge, so the row follows the open one.
  useEffect(() => {
    const current = tabs.current?.querySelector<HTMLElement>("[aria-current]");
    const row = tabs.current?.parentElement;
    if (current && row) row.scrollTo({ left: current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2, behavior: "smooth" });
  }, [key]);

  const show = (tool: string) => {
    setOpen(tool);
    window.history.replaceState(window.history.state, "", `#${tool}`);
  };

  return (
    <>
      <Navbar />
      <main className="min-h-svh">
        <div className="bg-brand text-white">
          <PageHeading title="Media team" intro="Plan the work, share out the duties and make the posts and videos, all in one place." titleClassName="text-[clamp(2.7rem,10.5vw,10rem)]" />
          <nav aria-label="Media tools" className="relative overflow-x-auto border-t border-white/25 [scrollbar-width:none]">
            <ul ref={tabs} className="mx-auto flex max-w-7xl gap-2 px-5 py-4 sm:px-8">
              {TOOLS.map((tool) => (
                <li key={tool.key}>
                  <button
                    type="button"
                    aria-current={tool.key === key ? "true" : undefined}
                    onClick={() => show(tool.key)}
                    className={cn(
                      "relative isolate whitespace-nowrap rounded-full px-5 py-2.5 font-semibold transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white",
                      tool.key === key ? "text-flame-foreground" : "hover:bg-white/15"
                    )}
                  >
                    {tool.key === key && <motion.span layoutId="media-tool" className="absolute inset-0 -z-10 rounded-full bg-flame" />}
                    {tool.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 md:py-14">
          <motion.section
            key={key}
            aria-label={label}
            initial={reducedMotion ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            <Tool />
          </motion.section>
        </div>
      </main>
      <Footer />
    </>
  );
};

export default Media;
