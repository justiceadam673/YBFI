import { useMemo } from "react";
import qrcode from "qrcode-generator";

/** The square code on a tag. An admin who scans it with a phone lands on that person in Participants. */
export const TagQrCode = ({ code, className }: { code: string; className?: string }) => {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(`${window.location.origin}/admin-participants?find=${encodeURIComponent(code)}`);
    qr.make();
    const count = qr.getModuleCount();
    let squares = "";
    for (let row = 0; row < count; row += 1) {
      for (let column = 0; column < count; column += 1) {
        if (qr.isDark(row, column)) squares += `M${column} ${row}h1v1h-1z`;
      }
    }
    return { size: count, path: squares };
  }, [code]);

  return (
    <svg viewBox={`-1 -1 ${size + 2} ${size + 2}`} role="img" aria-label="Code to scan at check-in" className={className} shapeRendering="crispEdges">
      <path d={path} fill="#0a0d24" />
    </svg>
  );
};
