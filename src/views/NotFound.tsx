import Link from "next/link";
import { Button } from "@/components/ui/button";

const NotFound = () => (
  <main className="flex min-h-screen flex-col justify-between gap-10 overflow-hidden bg-brand p-6 text-white lg:p-12">
    <p className="type-massive text-[38vw] leading-none text-flame lg:text-[min(32vw,60svh)]" aria-hidden="true">
      404
    </p>
    <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight lg:text-6xl">This page isn't here</h1>
        <p className="mt-3 text-lg">The link may be old or mistyped.</p>
      </div>
      <Button asChild size="lg" className="bg-flame text-flame-foreground hover:bg-flame/85">
        <Link href="/">Go to Home</Link>
      </Button>
    </div>
  </main>
);

export default NotFound;
