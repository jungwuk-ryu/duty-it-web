import { encode } from "uqr";
import { getSharedLinkUrl, type InviteKind } from "@/src/lib/shared-links";

/** The same address, for a phone to go on with. Black on white in the dark too, as scanners want it. */
export default function LinkQr({ kind, token }: { kind: InviteKind; token: string }) {
  const { data, size } = encode(getSharedLinkUrl(kind, token), { ecc: "M", border: 2 });
  const path = data.flatMap((row, y) => row.flatMap((isDark, x) => isDark ? [`M${x} ${y}h1v1h-1z`] : [])).join("");
  return (
    <svg role="img" aria-label="이 초대 링크의 QR" viewBox={`0 0 ${size} ${size}`} width={200} height={200} shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${size}v${size}h-${size}z`} /><path fill="#111" d={path} />
    </svg>
  );
}
