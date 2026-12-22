"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LetterEditor } from "@/components/letters/LetterEditor";
import { LetterSource } from "@/components/letters/LetterSource";
import { LoadState } from "@/components/media/shared";
import { AdminPage } from "@/components/site/AdminPage";
import { api } from "@/lib/api";
import { unwrap } from "@/lib/community";
import type { Letter, Letterhead } from "@/lib/letters";

const DRAFT = "ybfi-letter";
const KEY = ["letterhead"];

/** Turns any letter into a YBFI letter. The draft lives in this browser tab only, so a reload does not lose it. */
const AdminLetters = () => {
  const queryClient = useQueryClient();
  const letterhead = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.get<Letterhead>("letters/letterhead")), refetchOnWindowFocus: false });
  const [text, setText] = useState("");
  /** The original as it was when the letter was made from it, to compare with. */
  const [made, setMade] = useState<{ source: string; letter: Letter } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
      if (draft) {
        setText(draft.text);
        setMade(draft.made);
      }
    } catch {
      // Without storage the page works the same, only without a draft.
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(DRAFT, JSON.stringify({ text, made }));
    } catch {
      // See above.
    }
  }, [ready, text, made]);

  // Each step starts at its top, not where the last button was.
  const top = useRef<HTMLDivElement>(null);
  const go = (next: typeof made) => {
    setMade(next);
    top.current?.scrollIntoView();
  };

  return (
    <AdminPage title="Letters" intro="Upload any letter. It comes back corrected and set in the YBFI design, ready to print or send.">
      <div ref={top} className="scroll-mt-24" />
      {!letterhead.data || !ready ? (
        <LoadState isError={letterhead.isError} onRetry={letterhead.refetch} />
      ) : made ? (
        <LetterEditor
          source={made.source}
          letter={made.letter}
          onLetter={(letter) => setMade({ ...made, letter })}
          saved={letterhead.data}
          onSaved={(details) => queryClient.setQueryData(KEY, details)}
          onBack={() => go(null)}
        />
      ) : (
        <LetterSource text={text} onText={setText} letterhead={letterhead.data} onLetter={(letter) => go({ source: text, letter })} />
      )}
    </AdminPage>
  );
};

export default AdminLetters;
