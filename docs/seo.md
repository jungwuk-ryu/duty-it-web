# 듀잇 웹 검색 노출 정책과 운영

2026-10-22 AI 검색 관련 공식 근거는 [OpenAI 조사](geo/openai-research.md)와 [Google·Claude 조사](geo/google-claude-research.md)를 참고한다. `npm run geo:audit -- --base-url http://localhost:3000`으로 실행 중인 사이트의 검색·방문 봇별 공개 HTML, robots와 개인 화면 noindex를 점검할 수 있다. 상세 표본은 `--event-id`, `--job-id`, `--volunteer-id`, JSON 결과 저장은 `--output`으로 지정한다. 이 점검은 실제 봇 IP·검색 색인·모델 인용 성과 검증과 구분한다.

## 사이트맵

`/sitemap.xml`은 색인 파일이며 `/sitemap-static-0.xml`처럼 묶음 이름과 번호를 붙인 파일을 가리킨다. 묶음은 `static`, `types`, `job-lists`, `volunteer-lists`, `events`, `jobs`, `volunteers`다. 각 파일은 URL 50,000개 또는 압축 전 UTF-8 50MB에 도달하기 전에 분할한다. 공개 파일을 루트 경로에 두기 위해 Next.js rewrite를 사용한다. JSX가 없는 XML 응답은 `route.ts`에서 생성한다.

- 정적 URL: 홈, 행사·채용·봉사 목록, 듀잇 소개(`/about`), 이용약관, 개인정보 처리방침.
- 행사 유형: 듀잇 서버의 유형 목록 중 공개 행사(`ACTIVE`·`FINISHED`)가 하나 이상 있는 유형의 페이지. 행사 수집 결과에서 판정하므로 별도 요청이 없다.
- 채용·봉사 모음: 채용 통계와 조건·지역·기관별 페이지. 모집 중인 글이 기준 수를 채운 페이지만 넣는다. 페이지가 스스로 붙이는 `noindex`와 같은 기준이며 `src/lib/list-pages.ts`에서 정한다.
- 행사: 공개 `ACTIVE`와 `FINISHED`를 각각 마지막 커서까지 조회한다. 종료 행사는 기록으로 보존하고, 승인 대기 행사는 제외한다. 실제 포스터가 있으면 이미지 URL도 제공한다.
- 채용: 활성 상태이며 한국 시간 기준 접수 마감이 지나지 않은 상세 URL만 포함한다. 목록과 구조화 데이터에도 같은 마감 판정을 사용한다. 마감일 없이 오래 걸려 있어 이미 끝났을 수 있는 공고도 뺀다.
- 봉사: 모집이 끝나지 않았고 요약이 있으며, 서버가 간호·의료 현장·보건 캠페인으로 분류한 모집만 포함한다. 듀잇 행사에서 만들어진 봉사는 행사 상세가 대표 페이지이므로 뺀다.
- 중복 ID·URL은 제거한다. 커서 누락·반복·진행 중단, 응답 형식 오류, 요청 실패는 전체 생성 실패다. 임의의 100페이지 제한은 없다.
- `lastmod`는 API의 실제 수정·생성 시각을 사용한다. 채용기관 정보 수정도 반영한다. 봉사는 모집 글이 포털에 마지막으로 올라온 시각을, 홈과 목록 페이지는 그 안에 있는 가장 최근 글의 시각을 쓴다. 날짜가 없거나 유효하지 않거나 미래이면 해당 값을 사용하지 않는다. 요청 시각을 수정일로 대체하지 않는다. 현재 행사 API에는 수정일이 없어 행사와 행사 목록의 `lastmod`는 생략한다.

완성된 XML 묶음만 프로세스 메모리에 게시한다. 정상본의 유효기간은 5분이며 동시 생성은 하나로 합친다. 갱신 실패 시 생성 후 1시간 이내의 이전 정상본만 제공하고 `no-store`로 CDN에 다시 저장하지 않는다. 정상본이 없거나 너무 오래되었으면 `503`, `Retry-After: 60`을 반환한다. 실패 후 재시도 간격은 30초다. API 전체 수집은 최대 120초이며 시간 초과 시 일부 URL을 성공 응답으로 내보내지 않는다.

메모리 캐시는 인스턴스 간 공유되거나 재시작 후 유지되는 영구 저장소가 아니다. 새 인스턴스에서 API가 실패하면 503을 반환한다. 데이터가 커져 수집 시간이 제한에 가까워지면 백엔드의 전용 SEO 피드와 공유 객체 저장소로 생성 작업을 옮긴다. 운영 로그의 `Sitemap generation failed`와 `Serving last complete sitemap` 및 사이트맵별 URL 수 추이를 확인한다.

Google은 `priority`와 `changefreq`를 사용하지 않는다. 정확한 변경일과 정규 URL, 파일 한도를 우선한다. [Google 사이트맵 가이드](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

## 목록과 상세 URL

| 페이지 | canonical / 색인 정책 |
| --- | --- |
| `/events`, `/jobs`, `/volunteers` | 각 목록 자체 URL, 색인 허용 |
| `/events/types/{유형}` | 자체 URL, 공개 행사가 있으면 색인 허용, 없으면 `noindex, follow` |
| 대문자·밑줄 등 다른 표기의 유형 주소 | 소문자·하이픈 대표 주소로 영구 리다이렉트(308) |
| `/jobs/stats`, `/jobs/types/{조건}`, `/jobs/regions/{지역}`, `/volunteers/types/{종류}`, `/volunteers/regions/{지역}` | 자체 URL, 모집 중인 글이 5개 이상이면 색인 허용, 모자라면 `noindex, follow` |
| `/jobs/employers/{기관}`, `/volunteers/organizations/{기관}` | 자체 URL, 모집 중인 글이 2개 이상이면 색인 허용, 모자라면 `noindex, follow` |
| 위 모음 페이지의 `?sort=`, `?page=`, `?region=` 등 | 조건을 유지한 자체 URL, `noindex, follow` |
| 조건 없는 목록의 다음 쪽 | `/jobs?page=2`, `/volunteers?page=2`, `/events?cursor=...`처럼 위치를 유지한 자체 URL, 색인 허용. 채용과 봉사는 제목에 쪽 번호를 붙인다 |
| 검색어·주최·종류·지역·고용 형태·근무 조건·마감·종료 행사·다른 정렬 | 유효한 조건을 정규화한 자체 URL, `noindex, follow` |
| `view=list`, 기본값, 알 수 없는 파라미터(예전 `/jobs?cursor=...` 포함) | 대표 URL에서 표시 옵션·불필요한 파라미터 제거 |
| 잘못된 커서, 마지막 쪽을 넘는 번호 | 첫 페이지의 정상 URL로 임시 리다이렉트 |
| 없는 행사·채용·봉사, 승인 대기 행사, 서버 목록에 없는 유형, 없는 조건·지역 | 404 |
| 마감 채용 상세 | 정보는 200으로 보존, `noindex, follow`, 마감 표시, 지원 버튼과 JobPosting 제거 |
| 끝났을 수 있는 채용 상세 | 200, `noindex, follow`, 확인을 권하는 안내, 지원 버튼 유지, JobPosting 제거 |
| 봉사 상세 | 사이트맵에 넣는 모집만 색인 허용, 나머지는 `noindex, follow` |
| 로그인·행사 제보·개인 북마크·알림 | 색인 제외, 사이트맵 제외 |

`/events`를 조건 없이 열면 마감 임박, 월별 일정, 유형별 묶음을 보여 준다. 검색어·조건·정렬·커서가 있거나 `view=list`이면 검색과 필터가 있는 목록을 보여 준다.

서로 다른 다음 목록을 첫 페이지로 canonical 처리하지 않는다. 행사 페이지 이동은 실제 `href`를 가진 링크로 제공한다. 일반 클릭의 화면 전환, 새 탭 열기, 자바스크립트 없이 다음 페이지 열기를 지원한다. History API로 목록을 바꿀 때 canonical·robots·OG URL도 갱신한다. [Google 페이지네이션 가이드](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading)

행사 경로의 자동 `loading.tsx` 경계를 제거해 존재 여부와 커서 검증 전에 200 헤더가 전송되지 않도록 한다. 유효한 상세페이지의 부가 콘텐츠는 계속 Suspense로 표시하고, 클라이언트에서 행사 필터를 바꾸는 동안에는 기존 로딩 화면을 사용한다. [Next.js not-found 상태 코드](https://nextjs.org/docs/app/api-reference/file-conventions/not-found)

`robots.txt`는 공개 페이지와 사이트맵 수집을 허용하며 내부 `/api/`만 제외한다. `noindex` 페이지는 크롤러가 메타 태그를 읽을 수 있도록 robots.txt로 차단하지 않는다. [네이버 robots.txt 안내](https://searchadvisor.naver.com/guide/seo-basic-robots)

## 사이트 안의 검색

`/jobs`, `/volunteers`, `/events`의 검색은 웹 서버가 메모리에 둔 모집 중인 글에서 찾는다. 듀잇 API의 검색은 입력한 문구가 제목·직무·기관 이름 같은 일부 칸에 그대로 있는 글만 돌려준다. 근무지는 찾지 않고, 여러 낱말을 함께 입력하면 대부분 결과가 없다. 2026-12-24에 `수원`을 찾으면 API는 22건, 웹은 40건을 돌려줬다.

- 입력을 낱말로 나누고 모든 낱말이 맞는 글만 보여 준다(`src/lib/word-search.ts`). 제목, 기관, 직종, 근무지, 근무 조건과 본문을 본다. 조건마다 다른 이름은 `src/lib/job-types.ts`와 `src/lib/volunteer-types.ts`의 `also`, 행사 유형은 `src/lib/event-search.ts`에 적는다.
- 본문에서는 낱말의 첫머리만 맞춰 본다. `수원`이 `접수원서`에 걸리지 않게 하기 위해서다.
- `간호사`, `채용`, `모집`처럼 거의 모든 글에 맞는 말은 다른 낱말이 있으면 조건에서 뺀다.
- 이름이나 근무지가 맞는 글을 먼저, 본문에만 나오는 글을 나중에 보여 준다.
- 결과가 없으면 낱말 하나씩 찾는 링크를 보여 준다. 같은 검색어로 다른 두 목록을 찾는 링크는 항상 보여 준다.
- 채용의 지역 조건도 공고의 근무지로 판정한다. 같은 날 API의 광주·전남 조건은 근무지를 `전남광주통합특별시`로 적은 공고 95건 가운데 78건을 빠뜨렸다.
- 지난 행사와 돌봄·기타 봉사는 양이 많아 메모리에 두지 않고 API로 찾는다. 검색어가 없는 행사 목록도 API의 커서를 그대로 쓴다.

## 모음 페이지

간호사와 간호대학생이 실제로 찾는 말마다 모집 중인 글을 모아 보여 주는 페이지다. 채용은 조건·지역·기관별로, 봉사는 종류·지역·기관별로 나눈다. 분류 규칙은 `src/lib/job-types.ts`, `src/lib/job-regions.ts`, `src/lib/volunteer-types.ts`에 있다.

Google은 검색어만 바꾼 관문 페이지와 가치 없이 대량으로 만든 페이지를 스팸으로 본다. 모음 페이지는 다음 조건을 지킨다. [Google 스팸 정책](https://developers.google.com/search/docs/essentials/spam-policies)

- 그 조건에 맞는 실제 글과 그 글만으로 계산한 수치를 보여 주고, 무엇을 그 조건으로 세는지 규칙을 적는다. 화면에는 규칙의 첫 문장만, llms.txt에는 전체를 싣는다.
- 모집 중인 글이 기준보다 적으면 `noindex, follow`로 바꾸고 사이트맵과 llms.txt에서 뺀다. 글이 다시 늘면 자동으로 돌아온다. 기준은 5개이고, 기관 페이지는 2개다.
- 정렬·쪽·지역 조건은 같은 글을 다시 늘어놓은 것이므로 색인하지 않는다.
- 지역과 조건을 곱한 페이지(예: 서울 나이트 전담)나 구·동 단위 페이지를 만들지 않는다.
- 한 공고가 여러 자리를 뽑으면 해당하는 조건에 모두 넣는다. `D/E전담 1명, N전담 1명`은 데이·이브닝과 나이트 전담에 다 나온다. 통계와 홈의 근무 형태별 수도 같은 기준으로 세므로 합이 전체보다 클 수 있다. 월급은 어느 자리의 금액인지 알 수 없으므로, 근무 형태별 월급에는 그 형태만 뽑는 공고를 쓴다.
- 목록, 상세, 홈의 지역별 현황에서 링크로 오갈 수 있게 한다.

조건을 추가하기 전에 구직자가 실제로 쓰는 말인지, 공고 원문에서 확실히 읽을 수 있는지, 다른 조건과 목록이 거의 같지 않은지 확인한다. 채용 공고의 급여·근무·경력은 `src/lib/job-brief`가 원문에서 읽는다. 확실하지 않은 내용은 값으로 만들지 않고 원문 문구를 그대로 보여 준다.

화면의 수치는 문장으로 풀어 쓰지 않고 `모집 중인 공고 913건 · 12월 24일 기준`처럼 센 날과 함께 짧게 적는다. 기계가 읽는 llms.txt와 구조화 데이터의 설명에는 `2026년 12월 24일 기준으로 모집 중인 간호사 공고는 913건이에요`처럼 문장으로 적어서, 검색 결과나 AI 답변에 문장만 인용돼도 언제 무엇을 센 값인지 남긴다. 문장은 `describeJobs`, `describeEvents`, `describeVolunteers`, `describeStats`가 화면과 같은 집계로 만든다. 듀잇에 올라온 글을 센 값이며 전체 채용 시장의 통계로 표현하지 않는다.

모집 중인 글 전체는 프로세스 메모리에 둔다. 채용과 봉사는 10분, 행사는 5분이 지나면 뒤에서 다시 읽고, 읽지 못하면 6시간까지 이전 것을 쓴다. 이 목록이 꼭 필요하지 않은 홈과 상세 화면은 1.2초까지만 기다리고 해당 부분을 뺀다. `/jobs`, `/volunteers`와 모음 페이지는 목록을 읽지 못하면 오류(5xx)로 응답해 빈 페이지가 색인되지 않게 한다. 한 번도 읽지 못한 동안에는 3초마다, 이전 목록이 있으면 30초마다 다시 읽어 본다. 형식이 잘못된 글이 섞여 있으면 그 글만 빼고 나머지를 보여 주며, 뺀 글의 번호와 이유를 운영 로그에 `could not be read`로 남긴다.

## 구조화 데이터와 메타데이터

행사·채용·봉사 상세에는 BreadcrumbList를, 홈에는 WebSite를 제공한다. 행사 상세의 BreadcrumbList는 `듀잇 › 대외활동·행사 › 유형 › 행사`이며 유형 단계는 그 유형 페이지를 가리킨다. 채용과 봉사는 `듀잇 › 간호 채용 › 지역 › 공고`처럼 지역 단계를 두고, 근무지가 여러 지역인 공고는 지역 단계를 뺀다. 모음 페이지는 CollectionPage와 화면 순서 그대로의 ItemList를, 채용 통계는 집계 방법과 기준일을 적은 Dataset을 출력한다. 각 페이지의 제목·설명·canonical·OG·Twitter를 일치시킨다. 루트 canonical이 다른 페이지에 홈 주소를 상속하지 않도록 홈에서만 홈 canonical을 지정한다. [Google 사이트 이름](https://developers.google.com/search/docs/appearance/site-names)

`간호사 모집`처럼 원문 제목만으로는 검색 결과에서 글을 구별할 수 없는 경우가 많다. 제목에 빠진 정보만 덧붙인다. 채용은 기관 이름과 지역, 행사는 날짜와 주최·유형, 봉사는 기관과 지역이다. 설명은 급여·근무·경력·마감처럼 먼저 찾는 답으로 시작한다. 한 병원이 병동마다 낸 공고가 같은 설명이 되지 않도록 원문 제목을 끝에 적는다.

색인하는 페이지의 robots에는 `max-image-preview:large, max-snippet:-1, max-video-preview:-1`을 함께 적는다. 큰 이미지 미리보기를 허용해야 Google Discover에서도 큰 이미지로 표시될 수 있다. [Google robots 메타 태그](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag), [Google Discover](https://developers.google.com/search/docs/appearance/google-discover)

JobPosting은 원문 게시일(`postedAt`), 실제 채용기관, 직종, 설명할 본문, 근무예정지와 지원 링크가 확인된 공고에서만 출력한다. 직무 본문이 없으면 자격·전형·근무 조건에 적힌 글이 100자 이상일 때만 출력한다. `createdAt`은 듀잇 수집 시각이므로 원문 게시일로 쓰지 않는다. `expiresAt`은 정렬용 자정 값이므로 날짜형 마감은 한국 시간 23:59:59까지로 해석하고, 채용 시 마감·상시 공고의 마감일을 만들지 않는다. 본문에 표시하는 자격·근무시간·경력·학력·급여·복리후생·지원 정보를 HTML 설명에 포함한다. 직종 코드 접미사를 제목에서 제거하며, 본사 주소를 근무지로 대체하지 않는다. 지원은 고용24나 채용기관에서 하므로 `directApply`는 false다. [Google JobPosting 가이드](https://developers.google.com/search/docs/appearance/structured-data/job-posting)

- `baseSalary`: 공고에 적힌 금액을 적힌 단위(연·월·일·시간)로만 출력한다. 화면에 함께 보여 주는 환산 금액은 넣지 않는다. 공고 안에 금액이 두 가지로 적혀 있으면 생략한다.
- `jobLocation`: 시·도만 적힌 공고는 시·도까지만, 여러 시·도를 적은 공고는 적힌 곳을 모두 출력한다.
- `experienceRequirements`, `educationRequirements`, `workHours`, `jobBenefits`, `qualifications`: 원문에서 확실히 읽은 값만 넣는다. 앞의 두 속성은 Google의 베타 기능이다.
- 여러 직종을 함께 뽑는 공공기관(잡알리오) 공고: 원문이 직종별로 나뉘어 있으면 간호사가 지원할 수 있는 자리의 조건만 `qualifications`와 `experienceRequirements`에 넣고, 화면에서도 그 자리를 먼저 보여 준다(`src/lib/job-brief/positions.ts`). 나뉜 곳이 분명하지 않으면 원문을 그대로 쓴다. 설명(`description`)에는 원문 전체를 둔다.
- `totalJobOpenings`: 공공기관(잡알리오) 공고의 인원은 다른 직종까지 합한 수이므로 생략한다.
- 끝났을 수 있는 공고: 마감일이 없으면서 원문 게시일이 180일을 넘었거나, 제목에 적힌 연도의 채용이 끝났을 시기(다음 해 3월 1일)를 지난 공고다. 화면에 확인을 권하고 목록 끝으로 보내며, JobPosting·색인·사이트맵·새 글 피드에서 뺀다.
- 병원 채용 페이지에서 모은 공고의 `postedAt`에는 원문 게시일 대신 처음 확인한 날이 들어 있을 수 있다. 2026-12-24에 모집 중이던 병원 공고 316건 가운데 171건은 듀잇 등록일과의 차이가 하루 이내였다. 화면에는 `처음 확인한 날`로 적는다. 서버가 두 날짜를 구분해 제공하면 원문 게시일만 `datePosted`로 쓴다.

2026-09-11 운영 OpenAPI에는 로컬 사본에 없던 `postedAt`, `expiresAt`이 있다. 누락되는 이전 응답도 처리하되 원문 게시일이 없으면 JobPosting을 생성하지 않는다. [운영 OpenAPI](https://api.dutyit.net/v3/api-docs/DuIt%20OPEN%20API%20v1)

봉사 상세는 고용 형태가 `VOLUNTEER`인 JobPosting을 출력한다. 색인하는 모집이면서 모집 시작일, 활동 장소 주소, 60자 이상의 모집 글과 신청 링크가 포털에서 확인된 오프라인 봉사로 한정한다. 모집 글에는 담당자의 휴대전화 번호가 적힌 경우가 있어 데이터를 읽는 단계(`src/lib/schemas/volunteer.ts`)에서 가리고, 화면·구조화 데이터·피드에 같은 결과를 쓴다. 긴 원문은 `data-nosnippet`으로 표시해 검색 결과 발췌에서 뺀다.

한 봉사가 여러 회차를 모집하면 API의 봉사 요약에는 가장 빠른 회차의 마감일만 있다. 상세 화면과 `validThrough`는 열려 있는 회차를 모두 보고 마지막 마감일까지 모집 중으로 다룬다. 회차를 알 수 없는 목록과 공유 이미지에는 `첫 마감`이나 회차 수를 적는다.

행사 API에는 현재 **장소·주소, 취소·연기 상태, 생성·수정일이 없다**. 행사 제목·포스터·AI 요약에서 이 값을 추정하지 않는다. Google 행사 검색은 실제 물리적 장소와 주소를 필수로 요구하므로 행사 상세에서는 유효한 BreadcrumbList만 출력하고 Event 구조화 데이터는 출력하지 않는다. 백엔드에 검증된 장소명과 주소 필드가 추가되고 기존 데이터가 보완된 뒤, 필수 장소 정보가 완성된 행사에만 Event를 다시 활성화한다. API에 수정일이 추가되면 선택 필드로 읽어 사이트맵에 반영할 수 있다. [Google Event 가이드](https://developers.google.com/search/docs/appearance/structured-data/event)

## Google Indexing API 실행

`npm run seo:notify-jobs`는 배포된 **채용 상세 URL만** 알리는 운영 명령이다. 기본 실행은 전송 계획만 출력하며 네트워크 호출이나 자격증명이 필요 없다.

```sh
npm run seo:notify-jobs -- --url https://www.dutyit.net/jobs/6522
```

실제 전송 전 Google Cloud에서 Indexing API 활성화, 서비스 계정 생성, Search Console의 사이트 소유권 등록과 서비스 계정 권한, 사용 승인·할당량을 준비한다. `https://www.googleapis.com/auth/indexing` 범위를 가진 유효한 액세스 토큰을 로컬 실행 환경의 `GOOGLE_INDEXING_ACCESS_TOKEN`으로 전달한다. 토큰은 클라이언트 번들 또는 저장소에 넣지 않는다. [Google 준비 절차](https://developers.google.com/search/apis/indexing-api/v3/quickstart), [Google OAuth 서비스 계정 인증](https://developers.google.com/identity/protocols/oauth2/service-account)

```sh
# 활성 공고 추가·수정 또는 200으로 보존한 마감 공고의 noindex 갱신
npm run seo:notify-jobs -- --url https://www.dutyit.net/jobs/6522 --publish

# 실제 삭제되어 404/410을 반환하는 공고
npm run seo:notify-jobs -- --type URL_DELETED --url https://www.dutyit.net/jobs/6522 --publish
```

`--url`은 여러 번 지정할 수 있다. 전송 전에 모든 대상의 운영 응답을 확인한다. 갱신은 200·자체 canonical·JobPosting 또는 noindex가 있어야 하며, 삭제는 404/410이어야 한다. 다른 도메인·행사·목록·쿼리 URL을 거절한다. 성공한 URL은 한 줄씩 기록하고 실패 시 중단하므로 부분 성공 목록을 제외한 나머지만 다시 실행한다. API 수락은 색인 완료를 뜻하지 않는다. 수집기의 실제 추가·변경·마감 처리와 연동할 때에도 변경된 채용 URL만 할당량 범위에서 알린다. [Google Indexing API 사용법](https://developers.google.com/search/apis/indexing-api/v3/using-api)

## IndexNow 실행

`npm run seo:notify-indexnow`는 새로 생기거나 바뀌거나 사라진 주소를 IndexNow에 참여한 검색엔진에 알리는 운영 명령이다. 기본 실행은 보낼 주소만 출력하고, `--publish`를 붙여야 전송한다. [IndexNow 문서](https://www.indexnow.org/documentation)

```sh
# 배포된 사이트맵을 지난번 상태와 비교한다. 전송에 성공하면 상태 파일을 새로 쓴다.
npm run -s seo:notify-indexnow -- --state /path/to/indexnow-state.json
npm run -s seo:notify-indexnow -- --state /path/to/indexnow-state.json --publish

# 주소를 직접 지정한다. 여러 번 쓸 수 있다.
npm run -s seo:notify-indexnow -- --url https://www.dutyit.net/jobs/6522 --publish
```

상태 파일이 없는 첫 실행에서는 하루 안에 바뀐 주소만 고른다. 사이트맵 파일을 하나라도 읽지 못하면 멈춘다. 빠진 주소를 삭제된 것으로 잘못 알리지 않기 위해서다. 마감된 공고는 사이트맵에서 빠지므로 다음 실행 때 알리고, 검색엔진은 그 페이지의 `noindex`를 읽는다.

`src/lib/indexnow.ts`의 키는 `/{키}.txt`로 누구나 볼 수 있게 공개하는 값이며 비밀이 아니다. 전송 전에 배포된 키 파일을 확인하므로 배포한 뒤에만 보낼 수 있다. 현재 이 명령을 자동으로 실행하는 곳은 없다. 예약할 때에는 같은 주소를 10분 안에 다시 보내지 않도록 간격을 두고, 상태 파일을 배포 때 바뀌는 릴리스 폴더 밖에 둔다.

## 공유 이미지

목록·모음·상세 페이지는 저마다 1200×630 이미지를 가진다. 주소는 페이지 주소 앞에 `/og`, 뒤에 `.jpg?v={내용 해시}`를 붙인 것이다(`/jobs/6522` → `/og/jobs/6522.jpg?v=…`). 내용이 바뀌면 주소도 바뀌므로 1년 동안 캐시한다. 포스터를 읽지 못해 빠진 이미지만 5분 뒤에 다시 그린다. 지난 주소나 `v`가 없는 주소는 현재 주소로 307 리다이렉트한다.

- 메신저는 이미지를 오래 보관한다. `12월 31일까지`처럼 날짜로 적고 `D-3`처럼 날마다 달라지는 표현을 넣지 않는다.
- 그리는 방식을 바꾸면 `src/lib/share-card.ts`의 `DESIGN`을 1 올린다. 그대로 두면 CDN과 메신저에 이전 이미지가 남는다.
- 행사는 포스터를 함께 넣고, 포스터가 없거나 읽지 못하면 날짜를 넣는다.
- 글꼴은 `assets/fonts`의 Pretendard(OFL 1.1)를 원본 그대로 쓴다. 글꼴에 없는 글자는 그리기 전에 바꾸거나 뺀다.
- 이미지는 한 번에 두 장까지만 그린다.

## 새 글 피드

`/jobs/feed.xml`, `/events/feed.xml`, `/volunteers/feed.xml`은 새로 올라온 글을 최근 50개까지 담은 RSS 2.0이다. 목록 페이지의 `<link rel="alternate">`, 소개 페이지, llms.txt에서 안내한다. `pubDate`는 채용의 경우 듀잇에 올라온 시각, 봉사의 경우 포털에 마지막으로 올라온 시각이다. 행사 API에는 등록 시각이 없어 `pubDate`를 적지 않는다. 글을 읽지 못하면 빈 피드 대신 503을 반환한다.

네이버 서치어드바이저 등 피드를 받는 도구에는 계정에서 직접 제출한다. 제출 규칙은 각 도구의 화면에서 확인한다.

## 배포 후 확인

1. `/robots.txt`, `/sitemap.xml`과 모든 하위 파일이 200·유효한 XML인지 확인하고 URL 수가 예상과 맞는지 기록한다.
2. Google Search Console에 `https://www.dutyit.net/sitemap.xml`을 제출한다. 대표 행사, 기본 목록의 다음 페이지, 채용 상세의 선택 canonical과 읽힌 본문을 URL 검사로 확인한다.
3. 채용 상세와 봉사 상세를 Rich Results Test로 확인하고 마감 이후 JobPosting이 사라지는지 점검한다.
4. 네이버 서치어드바이저에서 robots 수집, 사이트맵 제출·처리 결과를 확인한다. [네이버 사이트맵 제출 안내](https://searchadvisor.naver.com/guide/request-feed)
5. 새 글 피드를 제출하고, 메신저에 상세 주소를 붙여 넣어 공유 이미지가 나오는지 확인한다.
6. 색인 보고서·구조화 데이터 오류·사이트맵 수집 오류·실제 노출 및 클릭을 관찰한다. 모음 페이지는 유형별로 나누어 색인 여부와 클릭을 보고, 오래 노출되지 않는 조건은 없애거나 합친다. 코드 변경만으로 검색 순위나 리치 결과 노출을 보장할 수는 없다.

계정 기반 사이트맵·피드 제출, 실제 Indexing API와 IndexNow 전송, 행사 API 확장은 웹 배포와 별도로 수행해야 한다.

## 서비스 소개와 AI용 사이트 안내

`/about`은 서비스 설명, 행사·채용·봉사 정보 출처, AI 요약의 확인 방법, 이용 FAQ, 새 글 피드와 공식 앱·문의 링크를 서버 HTML로 제공한다. 푸터에서 연결하고 정적 사이트맵에 포함한다. 확인되지 않은 운영자 실명, 법인명, 주소, 사용자 수, 갱신 주기는 추가하지 않는다.

`src/lib/site-info.ts`의 서비스 정보를 소개 페이지, JSON-LD, `/llms.txt`가 함께 사용한다. FAQ 질문·답변도 같은 배열에서 렌더링해 화면과 구조화 데이터가 달라지지 않게 한다. 루트 `Organization`의 식별자는 `https://www.dutyit.net/#organization`으로 고정하고 홈 `WebSite.publisher`와 소개 페이지가 이를 참조한다. 공식 앱 링크는 현재 웹에서 제공하는 App Store·Google Play 주소만 사용한다.

`/llms.txt`는 `text/plain; charset=utf-8`로 제공하는 보조 안내서다. 모집 현황(기준일을 적은 집계), 채용 조건·지역 페이지, 행사 유형, 봉사 종류·지역 페이지의 주소와 분류 기준을 사이트맵과 같은 기준으로 담는다. 요청마다 만들고 CDN이 5분간 보관한다. 서버를 읽지 못한 채 만든 내용은 1분만 보관한다. 듀잇은 서비스 기능·이용 안내와 듀잇에 올라온 글의 집계에 대한 원출처이며, 개별 행사·채용·봉사 조건의 원출처는 주최자와 채용기관, 모집 기관임을 구분한다. 수시로 달라지는 공고 전문이나 확인하지 못한 갱신 주기는 넣지 않는다.

2026-09-29 확인한 Google 문서에 따르면 FAQ 리치 결과는 2026-05-07부터 중단됐으며, `llms.txt`는 Google 검색 노출·순위에 영향을 주지 않는다. FAQPage는 실제 문답을 표현하는 용도이고, `llms.txt`는 이를 이용하는 다른 시스템을 위한 안내다. AI 인용이나 순위 상승의 보장 조건으로 취급하지 않는다. [Google 변경 기록](https://developers.google.com/search/updates#june-2026), [Google AI 기능 안내](https://developers.google.com/search/docs/appearance/ai-features)

`robots.txt`의 기존 `User-agent: *` 정책을 유지한다. 일반 검색, AI 검색, 학습 크롤러 모두 같은 공개 경로 허용과 `/api/` 제외 규칙을 받는다. 별도의 봇 그룹에 `Allow: /`만 추가하면 일반 그룹의 `/api/` 제한을 상속하지 않으므로 그런 중복 그룹은 만들지 않는다. 공개 수집 정책을 바꿀 때에는 검색 수집과 학습 수집을 구분해 검토한다. robots.txt는 접근 제어나 개인정보 보호 장치가 아니다.

## 재현 가능한 HTTP 점검

```sh
# 현재 운영 환경의 기준선 또는 배포 후 점검
npm run seo:audit -- --output /path/to/production-seo.json

# npm run build && npm run start -- --port 3000 으로 실행한 로컬 빌드
npm run seo:audit -- --base-url http://localhost:3000 --output /path/to/local-seo.json
```

`seo:audit`는 로그인·JavaScript 실행 없이 응답을 읽는다. 홈·목록·통계·소개, 개인 페이지의 noindex, 실제 404, robots.txt, llms.txt, 네이버 확인 파일과 IndexNow 키 파일, 새 글 피드, 사이트맵의 모든 하위 파일, 행사·채용·봉사 상세와 모음 페이지의 종류별 1개씩, 상세의 공유 이미지를 점검한다. HTTP 상태, 제목·설명·대표 주소·소셜 메타, JSON-LD 파싱, 가시 FAQ 일치, 사이트맵 URL 수를 JSON으로 남긴다. 로컬에서도 canonical은 운영 도메인이어야 한다. 실패한 검사가 있거나 요청이 실패하면 종료 코드 1을 반환한다. robots 검사는 기본 정책의 회귀 점검이며 전체 robots 구문 해석기는 아니다.

이 명령은 표본 점검이다. 모든 상세 페이지의 품질, 구조화 데이터 전체 스키마 적합성, Google이 실제 선택한 canonical, 네이버 사이트 등록 완료, 실제 검색 순위·인용을 증명하지 않는다. 릴리스 점검 때 실행하고, URL 수의 급감은 API 데이터 변화와 함께 확인한다. HTML 전체나 인증 정보는 보고서에 저장하지 않는다.

이번 기준선과 후속 측정 방법은 [2026-09-29 SEO 점검](seo-audit-2026-09-29.md), 콘텐츠 후보는 [질문 백로그](../content/backlog.md)에 기록한다.

## 행사 유형

행사 유형은 듀잇 서버가 관리한다(`GET /api/v1/event-types`). 관리자가 유형을 추가하면 웹 배포 없이 유형 페이지·필터·제보 폼·구독 목록에 나타난다.

- 캐시: 서버 인스턴스마다 서버 목록을 메모리에 5분간 둔다. 5분이 지나면 화면은 기존 목록으로 바로 그리고, 뒤에서 ETag로 다시 묻는다(바뀌지 않았으면 304). Next 데이터 캐시는 쓰지 않는다. 200 응답만 남기는 탓에 서버를 롤백한 뒤에도 새 목록과 새 필터를 계속 쓰기 때문이다.
- 장애: 서버를 읽지 못하면 마지막으로 읽은 목록이나 기본 11개 유형으로 그리고 30초 뒤 다시 묻는다. 이때 목록에 없는 유형 주소는 404 대신 오류(5xx)로 응답해 검색엔진이 나중에 다시 확인하도록 한다. 403은 방화벽 거절로 보고 장애처럼 다룬다.
- 목록 API가 없는 서버: 배포 전이나 롤백 후의 서버는 로그인 없는 요청에 401·404·405·410으로 답한다. 이 서버에는 기본 11개 유형만 있으므로 그 목록을 실제 목록으로 쓰고, 행사 목록의 유형 필터도 그 서버가 읽는 옛 `types`로 보낸다. 서버 목록을 읽은 동안에는 정확히 고른 유형만 나오는 `typeCodes`를 쓴다. 웹은 5분 안에 롤백을 알아차리므로 재배포가 필요 없다.

유형마다 하나의 대표 페이지 `/events/types/{유형}`을 둔다. 주소는 유형 코드를 소문자로 바꾸고 밑줄을 하이픈으로 바꾼 것이다(`CONTINUING_EDUCATION` → `continuing-education`). 다른 표기는 대표 주소로 영구 리다이렉트한다. 한 단계 경로 `/events/{단어}`는 행사 상세 모달이 가로채므로 유형 페이지는 두 단계 경로를 쓰고, 유형 목록만 보여 주는 `/events/types` 페이지는 만들지 않는다.

페이지는 서버 HTML로 유형 이름(H1), 서버가 정한 유형 정의의 첫 문장, 모집 중인 행사 최대 24개, 모집 중인 행사가 4개 미만이면 최근 마친 행사, 조건 검색과 다른 유형 링크를 보여 준다. 제목은 `간호 {유형} 일정·모집 | 듀잇`이고(기타는 `기타 간호 행사`), 설명은 유형 정의로 시작한다. JSON-LD는 CollectionPage, DefinedTerm(듀잇 행사 유형 DefinedTermSet의 한 항목), 화면의 행사와 같은 ItemList, BreadcrumbList를 하나의 `@graph`로 출력한다. 공개 행사가 없는 유형은 내용이 없으므로 `noindex, follow`로 두고 사이트맵에서도 뺀다.

`/events?types=…` 필터 화면은 기존 정책대로 `noindex, follow`와 자체 canonical을 유지한다. noindex 페이지의 canonical을 다른 주소로 돌리면 신호가 충돌하므로 유형 페이지로 canonical 처리하지 않는다. 대표 목록과 홈의 유형 버튼, 행사 상세의 유형 표시가 유형 페이지로 연결한다. 유형 페이지의 알림 버튼은 누르는 즉시 상태가 바뀌고, 서버가 거절하면 되돌린 뒤 이유를 보여 준다. 버튼 이름은 상태와 관계없이 `새 {유형} 알림`이고 켜짐 여부는 `aria-pressed`와 채운 모양으로 나타낸다.

## 홈

홈의 제목은 `간호사 채용·간호대학생 대외활동·봉사 | 듀잇`이다. 간호대학생, 예비간호사, 간호사가 먼저 찾는 내용을 차례로 보여 주고 각 묶음에서 대표 목록과 모음 페이지로 연결한다. 근무표에 맞는 일정 찾기는 브라우저에서만 계산하며 입력한 근무표는 그 브라우저에 저장하고 서버로 보내지 않는다.

국가시험일과 합격자 발표일은 `src/lib/exam-days.ts`에 출처와 함께 적는다. 지난 날짜는 화면에서 자동으로 빠지므로, 다음 회차가 공고되면 한국보건의료인국가시험원 안내에서 확인해 추가한다.

## 대외활동 키워드 운영

`/events`를 간호 분야 대외활동 검색의 대표 페이지로 사용한다. 제목은 `간호대학생·간호사 대외활동 | 봉사·서포터즈·공모전 | 듀잇`이며 H1과 첫 설명에도 대상과 콘텐츠 범위를 명시한다. 홈은 대외활동과 채용을 함께 안내하고, 홈 버튼·주요 메뉴·소개 FAQ에서 `/events`로 연결한다. 봉사·서포터즈·공모전 선택 가이드는 실제 모집요강을 확인하도록 안내하며 참가 자격이나 활동 혜택을 추정하지 않는다.

필터·검색 화면은 기존의 `noindex, follow`와 자체 canonical을 유지한다. 키워드별 별도 복제 페이지나 자동 연도별 URL은 만들지 않는다. 서버가 관리하는 행사 유형마다 하나씩 두는 유형 페이지와 채용·봉사의 모음 페이지는 예외이며 위 절을 따른다. History API로 검색·필터를 바꿀 때 서버와 동일한 메타데이터 함수로 제목·설명·OG·Twitter·canonical·robots를 갱신한다. `seo:audit`는 대표 페이지의 H1·제목·가이드·유형 페이지 링크, 검색·필터 2개 표본의 noindex, 유형 주소의 대표 주소 리다이렉트, 사이트맵의 유형 페이지 1개(구조화 데이터와 다른 유형 링크), llms.txt의 유형 목록도 검사한다.

배포 후 Search Console과 네이버에서 `대외활동`, `간호대학생 대외활동`, `간호학과 대외활동`, `간호사 대외활동`을 구분해 `/events`의 노출·클릭·CTR·평균 순위를 비교한다. 봉사·서포터즈·공모전 관련 검색어도 별도로 분류한다. 이들은 최적화 대상이며 검색량·상위 노출을 확인했다는 뜻이 아니다. 첫 점검은 배포 후 14일, 기간 비교는 집계 지연과 요일 구성을 고려한다.

짧고 정확한 제목과 가시 H1·링크 텍스트를 정합시키는 접근은 [Google 제목 링크 안내](https://developers.google.com/search/docs/appearance/title-link)에 근거한다. 대외활동 검색량이나 순위 상승을 수치로 가정하지 않는다.
