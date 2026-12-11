import { buttonVariants } from "@/src/components/ui/button";
import { BookmarkIconButton } from "@/src/components/ui/bookmark-icon-button";
import { fetchJobDetail } from "@/src/lib/api/job-detail";
import { getJobDeadlineLabel, getJobEmploymentSummary, getJobTitle, isJobOpen } from "@/src/lib/jobs";
import { getJobClosingLabel } from "@/src/lib/job-list-summary";
import { getJobSource } from "@/src/lib/job-source";
import { getJobCanonicalUrl, getJobMetadataDescription, getJobStructuredData } from "@/src/lib/job-seo";
import { getBreadcrumbStructuredData, getPageMetadata, serializeJsonLd } from "@/src/lib/seo";
import { getKoreanDate } from "@/src/lib/seo-date";
import { isHttpUrl } from "@/src/lib/url";
import { ArrowLeft, BriefcaseBusiness, Building2, CalendarClock, ExternalLink, FileText, GraduationCap, HeartPulse, Landmark, MapPin, Phone, Send, ShieldAlert, UsersRound, WalletCards } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

type Props = { params: Promise<{ jobPostingId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const job = await fetchJobDetail((await params).jobPostingId);
    return getPageMetadata({
        title: `${getJobTitle(job)} | 듀잇`,
        description: getJobMetadataDescription(job),
        url: getJobCanonicalUrl(job.id),
        index: isJobOpen(job),
    });
}

export default async function JobPostingPage({ params }: Props) {
    const job = await fetchJobDetail((await params).jobPostingId);
    const open = isJobOpen(job);
    const source = getJobSource(job);
    const sourceUrl = isHttpUrl(job.dtlRecrContUrl) ? job.dtlRecrContUrl : null;
    const applicationUrl = open ? sourceUrl : null;
    const closingLabel = getJobClosingLabel(job);
    const postedDate = getKoreanDate(job.postedAt);
    const jobData = getJobStructuredData(job);
    const breadcrumbs = getBreadcrumbStructuredData("jobs", getJobTitle(job), getJobCanonicalUrl(job.id));

    return (
        <div className="container mx-auto mb-8 max-w-5xl px-4 py-8 md:py-10">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jobData ? [breadcrumbs, jobData] : breadcrumbs) }} />
            <Link href="/jobs" className={`${buttonVariants({ variant: "ghost", className: "-ml-3 mb-5 text-foreground" })}`}>
                <ArrowLeft data-icon="inline-start" className="text-muted-foreground" aria-hidden="true" />
                채용 공고 목록
            </Link>

            <article className="overflow-hidden rounded-2xl border border-border/80 bg-background shadow-[0_16px_40px_rgba(15,23,42,0.08),0_2px_8px_rgba(15,23,42,0.04)]">
                <header className="border-b border-border/60 px-5 py-6 md:px-8 md:py-8">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-bold ${closingLabel.startsWith("D-") ? "text-brand" : "text-muted-foreground"}`}>{closingLabel}</span>
                        <span className="text-sm font-medium text-muted-foreground">{job.jobsNm || "간호 채용"}</span>
                    </div>
                    <p className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
                        <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        {job.company.corpNm || "기업 정보 미등록"}
                    </p>
                    <h1 className="mt-2 text-2xl font-bold leading-snug text-foreground md:text-3xl">{getJobTitle(job)}</h1>
                    {!open && <p className="mt-3 text-sm text-muted-foreground">접수가 마감된 공고입니다. 다른 채용 공고를 확인해 주세요.</p>}
                    <div className="mt-6 flex flex-wrap gap-2">
                        <BookmarkIconButton kind="jobs" itemId={job.id} title={getJobTitle(job)} initialSaved={job.isBookmarked} />
                        {applicationUrl && (
                            <a href={applicationUrl} target="_blank" rel="noreferrer" className={buttonVariants({ className: "h-10 bg-primary text-white hover:bg-primary/90" })}>
                                {source.applyLabel}
                                <ExternalLink data-icon="inline-end" aria-hidden="true" />
                            </a>
                        )}
                        <Link href="/jobs" className={buttonVariants({ variant: "outline", className: "h-10 border-input text-foreground" })}>다른 공고 보기</Link>
                    </div>
                </header>

                <div className="flex flex-col gap-8 px-5 py-6 md:px-8 md:py-8">
                    <section aria-labelledby="job-summary">
                        <h2 id="job-summary" className="text-lg font-bold text-foreground">채용 요약</h2>
                        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                            <DetailMeta icon={MapPin} label="근무지" value={job.workRegion.trim() || "원문 확인 필요"} />
                            <DetailMeta icon={BriefcaseBusiness} label="고용 형태" value={job.empTpNm.trim() ? getJobEmploymentSummary(job) : "원문 확인 필요"} />
                            <DetailMeta icon={WalletCards} label="급여" value={job.salTpNm.trim() || "원문 확인 필요"} />
                            <DetailMeta icon={CalendarClock} label="접수 마감" value={job.receiptCloseDt.trim() ? getJobDeadlineLabel(job.receiptCloseDt) : "원문 확인 필요"} />
                            {postedDate && <DetailMeta icon={CalendarClock} label={source.postedDateLabel} value={postedDate} />}
                            <DetailMeta icon={UsersRound} label="모집 인원" value={job.collectPsncnt ? `${job.collectPsncnt}명` : "원문 확인 필요"} />
                            <DetailMeta icon={GraduationCap} label="경력·학력" value={`${job.enterTpNm.trim() || "경력 원문 확인 필요"} · ${job.eduNm.trim() || "학력 원문 확인 필요"}`} />
                        </dl>
                    </section>

                    <TextSection title="직무 내용" icon={FileText} content={job.jobCont} />
                    <TextSection title="근무 조건" icon={CalendarClock} content={job.workdayWorkhrCont} />

                    <section className="border-t border-border/60 pt-7" aria-labelledby="application-info">
                        <h2 id="application-info" className="text-lg font-bold text-foreground">지원 정보</h2>
                        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                            <DetailMeta icon={Send} label="접수 방법" value={job.rcptMthd || "확인 필요"} />
                            <DetailMeta icon={FileText} label="제출 서류" value={job.submitDoc || "확인 필요"} />
                            <DetailMeta icon={UsersRound} label="전형 방법" value={job.selMthd || "확인 필요"} />
                            {hasPhoneNumber(job.contactTelno) && <DetailMeta icon={Phone} label="문의 전화" value={job.contactTelno} />}
                        </dl>
                    </section>

                    <aside className="rounded-xl border border-border bg-muted/50 p-5 md:p-6" aria-labelledby="defaulter-notice">
                        <div className="flex items-start gap-3">
                            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                            <div className="min-w-0">
                                <h2 id="defaulter-notice" className="text-base font-bold text-foreground">지원 전, 체불사업주 명단을 확인해 주세요</h2>
                                <p className="mt-2 text-sm leading-6 text-foreground">
                                    이 공고의 사업주가 체불사업주 명단에 포함되어 있는지 확인해 주세요. 직업안정법 제25조(직업정보제공사업자의 준수 사항) 제1호에 따라 고용노동부의 공개 명단을 안내합니다.
                                </p>
                                <a
                                    href="https://www.moel.go.kr/info/defaulter/defaulterList.do"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-foreground underline underline-offset-4 hover:text-muted-foreground"
                                >
                                    체불사업주 명단 확인하기
                                    <ExternalLink className="size-4 text-muted-foreground" aria-hidden="true" />
                                </a>
                            </div>
                        </div>
                    </aside>

                    {(job.certificate || job.major || job.pfCond || job.etcPfCond) && (
                        <section className="border-t border-border/60 pt-7" aria-labelledby="qualifications">
                            <h2 id="qualifications" className="text-lg font-bold text-foreground">자격 및 우대사항</h2>
                            <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                                {job.certificate && <DetailMeta icon={HeartPulse} label="자격증" value={job.certificate} />}
                                {job.major && <DetailMeta icon={GraduationCap} label="전공" value={job.major} />}
                                {job.pfCond && <DetailMeta icon={Landmark} label="우대 조건" value={job.pfCond} />}
                                {job.etcPfCond && <DetailMeta icon={FileText} label="기타 조건" value={job.etcPfCond} />}
                            </dl>
                        </section>
                    )}

                    {(job.fourIns || job.retirepay || job.etcWelfare) && (
                        <section className="border-t border-border/60 pt-7" aria-labelledby="benefits">
                            <h2 id="benefits" className="text-lg font-bold text-foreground">복리후생</h2>
                            <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                                {job.fourIns && <DetailMeta icon={HeartPulse} label="4대 보험" value={job.fourIns} />}
                                {job.retirepay && <DetailMeta icon={WalletCards} label="퇴직급여" value={job.retirepay} />}
                                {job.etcWelfare && <DetailMeta icon={HeartPulse} label="기타 복지" value={job.etcWelfare} />}
                            </dl>
                        </section>
                    )}

                    <section className="border-t border-border/60 pt-7" aria-label="채용 정보 출처">
                        <p className="mb-3 text-sm leading-7 text-muted-foreground">{source.attribution}</p>
                        {sourceUrl && <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand underline underline-offset-4">
                            {source.originalLinkLabel}<ExternalLink size={14} aria-hidden="true" /><span className="sr-only"> (새 탭)</span>
                        </a>}
                        {source.showWork24Mark && <>
                            <Image
                                src="/job-information-source-work24.svg"
                                alt="고용24 제공 채용 정보 출처"
                                width={360}
                                height={77}
                                className="mx-auto h-auto w-full max-w-[360px] dark:hidden"
                            />
                            <Image
                                src="/job-information-source-work24-dark.svg"
                                alt=""
                                width={360}
                                height={77}
                                aria-hidden="true"
                                className="mx-auto hidden h-auto w-full max-w-[360px] dark:block"
                            />
                        </>}
                    </section>
                </div>
            </article>
        </div>
    );
}

function DetailMeta({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
    return (
        <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground"><Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{label}</dt>
            <dd className="mt-1 whitespace-pre-line break-words font-semibold leading-6 text-foreground">{value}</dd>
        </div>
    );
}

function TextSection({ title, icon: Icon, content }: { title: string; icon: typeof FileText; content: string }) {
    if (!content) return null;

    return (
        <section className="border-t border-border/60 pt-7">
            <h2 className="flex items-center gap-2 text-lg font-bold text-foreground"><Icon className="size-5 text-muted-foreground" aria-hidden="true" />{title}</h2>
            <p className="mt-4 whitespace-pre-line break-words leading-7 text-foreground">{content}</p>
        </section>
    );
}

function hasPhoneNumber(value: string): boolean {
    return value !== "" && value !== "--";
}
