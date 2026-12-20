import type { Metadata } from "next";

import SubmitEventForm from "@/src/components/SubmitEventForm";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";

export const metadata: Metadata = {
    robots: { index: false, follow: true },
    title: "행사 제보하기 | 듀잇",
    description: "듀잇에 간호 행사를 제보해 주세요. 검토 후 행사 목록에 반영됩니다.",
    alternates: {
        canonical: "/submit-event",
    },
};

export default async function SubmitEventPage() {
    const { types } = await getEventTypeCatalog();
    return (
        <section className="px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
            <div className="mx-auto w-full max-w-3xl">
                <SubmitEventForm eventTypes={types.map(({ code, name }) => ({ code, name }))} />
            </div>
        </section>
    );
}
