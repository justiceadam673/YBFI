"use client";

import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

/** One page of a PDF. Load it with next/dynamic and ssr: false, because the PDF library only runs in a browser. */
export default function PdfPage({ file, page, onPages }: { file: string; page: number; onPages: (count: number) => void }) {
  return (
    <Document file={file} onLoadSuccess={({ numPages }) => onPages(numPages)} className="flex flex-col items-center">
      <Page pageNumber={page} className="max-w-full" />
    </Document>
  );
}
