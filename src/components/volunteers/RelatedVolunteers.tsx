import { ArrowRight } from "lucide-react";
import Link from "next/link";
import styles from "@/src/components/ui/related.module.css";
import type { VolunteerProgram } from "@/src/lib/schemas/volunteer";
import { similarPrograms } from "@/src/lib/volunteer-market";
import { getVolunteerRegion, organizationHref, volunteerRegionHref } from "@/src/lib/volunteers";
import { VolunteerGrid } from "./VolunteerCard";

/** Where to go on from one program: others of its organization, and others nearby. */
export function RelatedVolunteers({ programs, target, now }: { programs: readonly VolunteerProgram[]; target: VolunteerProgram; now: Date }) {
  const { organization, sigungu } = target;
  const same = programs.filter((program) => program.organization.id === organization.id && program.id !== target.id);
  const similar = similarPrograms(programs, target, 6);
  const region = getVolunteerRegion(target);
  if (same.length === 0 && similar.length === 0) return null;

  return (
    <div className={styles.related}>
      {same.length > 0 && (
        <section aria-labelledby="same-organization-title">
          <div className={styles.heading}>
            <h2 id="same-organization-title">{organization.name}의 다른 봉사</h2>
            {same.length > 3 && <Link href={organizationHref(organization.id)} prefetch={false}>모두 보기<ArrowRight size={16} aria-hidden /></Link>}
          </div>
          <VolunteerGrid programs={same.slice(0, 3)} now={now} />
        </section>
      )}
      {similar.length > 0 && (
        <section aria-labelledby="similar-title">
          <div className={styles.heading}>
            <h2 id="similar-title">{region ? `${region.label}${sigungu && similar.every((program) => program.sigungu === sigungu) ? ` ${sigungu}` : ""}의 다른 봉사` : "비슷한 봉사"}</h2>
            {region && <Link href={volunteerRegionHref(region)} prefetch={false}>{region.label} 봉사 모두 보기<ArrowRight size={16} aria-hidden /></Link>}
          </div>
          <VolunteerGrid programs={similar} now={now} />
        </section>
      )}
    </div>
  );
}
