"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page } from "react-pdf";
import "@/components/letters/pdfjs";

/** The finished PDF, page by page. Load it with next/dynamic and ssr: false, because the PDF library only runs in a browser. */
export default function LetterPreview({ file, onPages }: { file: Blob; onPages: (count: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    // The shape of an A4 page is kept while a new version is drawn, so the page does not jump.
    <div ref={box} className="aspect-[210/297] bg-white has-[canvas]:aspect-auto">
      {width > 0 && (
        <Document
          file={file}
          loading=""
          onLoadSuccess={({ numPages }) => {
            setPages(numPages);
            onPages(numPages);
          }}
          className="space-y-4"
        >
          {Array.from({ length: pages }, (_, index) => (
            <Page key={index} pageNumber={index + 1} width={width} loading="" renderTextLayer={false} renderAnnotationLayer={false} />
          ))}
        </Document>
      )}
    </div>
  );
}
