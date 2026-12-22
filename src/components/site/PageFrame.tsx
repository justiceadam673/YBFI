import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { PageHeading } from "@/components/site/PageHeading";
import { cn } from "@/lib/utils";

interface PageFrameProps {
  title: string;
  intro: string;
  /** Colours of the heading. */
  colour: string;
  /** Buttons shown beside the intro. */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Menu, coloured heading, content on the site's grid, footer. */
export const PageFrame = ({ title, intro, colour, actions, className, children }: PageFrameProps) => (
  <>
    <Navbar />
    <main className="min-h-svh">
      <PageHeading title={title} intro={intro} className={colour}>
        {actions}
      </PageHeading>
      <div className={cn("mx-auto max-w-7xl px-5 py-12 sm:px-8 md:py-20", className)}>{children}</div>
    </main>
    <Footer />
  </>
);
