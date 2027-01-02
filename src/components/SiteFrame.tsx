"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The site's header, footer, banners and analytics around a page. Links people send each
 * other, in `app/(link)`, do without: each has one thing to do, and analytics would take
 * their addresses along (docs/shared-links.md).
 */
export default function SiteFrame({ before, after, children }: { before: ReactNode; after: ReactNode; children: ReactNode }) {
  if (useSelectedLayoutSegment() === "(link)") return children;
  return (
    <>
      {before}
      <main id="main" tabIndex={-1} className="flex-1 scroll-mt-24 bg-canvas outline-none">
        {children}
      </main>
      {after}
    </>
  );
}
