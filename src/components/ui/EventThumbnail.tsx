"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { uploadUrl } from "@/src/lib/upload";

const EVENT_THUMBNAIL_FALLBACK = "/event-thumbnail-placeholder.svg";

type Props = {
    alt: string;
    className: string;
    eager?: boolean;
    /** Shown without a picture, or for one that does not load. */
    fallback?: ReactNode;
    priority?: boolean;
    quality?: number;
    sizes?: string;
    src: string | null;
};

export default function EventThumbnail({
    alt,
    className,
    eager = false,
    fallback,
    priority = false,
    quality,
    sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 100vw",
    src,
}: Props) {
    const preferredSrc = getEventThumbnailSource(src);
    const [failedSources, setFailedSources] = useState<ReadonlySet<string>>(() => new Set());
    const imageSrc = failedSources.has(preferredSrc) ? EVENT_THUMBNAIL_FALLBACK : preferredSrc;
    const [isBanner, setIsBanner] = useState(false);
    if (fallback && imageSrc === EVENT_THUMBNAIL_FALLBACK) return fallback;

    return (
        <Image
            src={imageSrc}
            // Event uploads are served directly so Vercel's transformation quota cannot hide them.
            unoptimized={!imageSrc.startsWith("/")}
            alt={alt}
            fill
            // Posters are cut to their top, but of a wide logo that leaves only the middle letters.
            style={isBanner ? { objectFit: "contain", objectPosition: "center" } : undefined}
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setIsBanner(naturalWidth > naturalHeight * 1.8)}
            loading={priority ? undefined : eager ? "eager" : undefined}
            onError={() => {
                if (imageSrc !== EVENT_THUMBNAIL_FALLBACK) {
                    setFailedSources((currentSources) => {
                        if (currentSources.has(preferredSrc)) return currentSources;

                        const nextSources = new Set(currentSources);
                        nextSources.add(preferredSrc);
                        return nextSources;
                    });
                }
            }}
            priority={priority}
            quality={quality}
            className={className}
            sizes={sizes}
        />
    );
}

function getEventThumbnailSource(src: string | null): string {
    const path = src?.trim();
    return path?.startsWith("/") ? path : uploadUrl(src) ?? EVENT_THUMBNAIL_FALLBACK;
}
