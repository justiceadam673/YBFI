"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { PageHeading } from "@/components/site/PageHeading";
import { TransitionLink } from "@/components/site/PageTransition";
import { adminLinks } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AdminPageProps {
  title: string;
  intro: string;
  /** Buttons shown beside the intro. */
  actions?: ReactNode;
  children: ReactNode;
}

/** The frame every admin page shares: the dark heading, links between admin pages, then the content. */
export const AdminPage = ({ title, intro, actions, children }: AdminPageProps) => {
  const pathname = usePathname();
  const links = useRef<HTMLElement>(null);
  // On a phone the links don't all fit, so bring the current one into view.
  useEffect(() => {
    const current = links.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (links.current && current) links.current.scrollLeft = current.offsetLeft - links.current.offsetLeft - 20;
  }, [pathname]);
  return (
    <>
      <Navbar />
      <main className="min-h-svh">
        <div className="bg-ink text-white">
          <PageHeading title={title} intro={intro} titleClassName="text-[clamp(1.9rem,9.5vw,9rem)]">
            {actions}
          </PageHeading>
          <nav ref={links} aria-label="Admin pages" className="overflow-x-auto border-t border-white/20 [scrollbar-width:none]">
            <ul className="mx-auto flex max-w-7xl gap-2 px-5 py-4 sm:px-8">
              {adminLinks.map((link) => {
                const current = pathname === link.path;
                return (
                  <li key={link.path}>
                    <TransitionLink
                      href={link.path}
                      label={link.name}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "block whitespace-nowrap rounded-full px-5 py-2.5 font-semibold transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white",
                        current ? "bg-flame text-flame-foreground" : "hover:bg-white/15"
                      )}
                    >
                      {link.name}
                    </TransitionLink>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 md:py-14">{children}</div>
      </main>
      <Footer />
    </>
  );
};

export interface CountFilter<Key extends string> {
  key: Key;
  label: string;
  count: number;
}

interface CountFiltersProps<Key extends string> {
  label: string;
  items: CountFilter<Key>[];
  value: Key;
  onChange: (key: Key) => void;
}

/** Large numbers that also filter the list below them. */
export function CountFilters<Key extends string>({ label, items, value, onChange }: CountFiltersProps<Key>) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-3 md:auto-cols-fr md:grid-flow-col md:grid-cols-none">
      {items.map((item) => {
        const selected = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(item.key)}
            className={cn(
              "relative overflow-hidden rounded-3xl bg-card p-5 text-left transition-colors duration-300 last:odd:col-span-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary md:p-6 md:last:odd:col-span-1",
              selected ? "text-white" : "hover:bg-secondary"
            )}
          >
            {selected && (
              <motion.span
                layoutId={`${label}-selected`}
                className="absolute inset-0 rounded-3xl bg-brand"
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
              />
            )}
            <span className="type-massive relative block text-5xl tabular-nums md:text-7xl">{item.count}</span>
            <span className="relative mt-3 block font-semibold">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
