# 듀잇 웹

[서비스 바로가기](https://www.dutyit.net/) · [서비스 상태](https://status.dutyit.net/) · [듀잇 앱 저장소](https://github.com/jungwuk-ryu/duty-it)

듀잇 웹은 간호사와 간호대학생이 대외활동·행사와 채용 공고를 한곳에서 찾는 서비스입니다. 봉사·서포터즈·공모전부터 학술대회·교육까지 탐색하고, 관심 있는 행사와 공고를 북마크할 수 있습니다. 신청·지원 조건은 연결된 주최자 또는 채용기관의 원문에서 최종 확인해 주세요.

![듀잇 웹 홈 화면](docs/screenshots/home-overview-2026-09-29.png)

## 주요 화면

| 경로 | 제공 내용 |
| --- | --- |
| `/` | 최근 대외활동·행사와 채용 공고, 앱 기능 안내 |
| `/events` | 행사 검색·종류별 탐색, 봉사·서포터즈·공모전 안내 |
| `/events/[eventId]` | 일정·주최자·원문 링크, 북마크와 캘린더 저장 |
| `/jobs` | 채용 공고 검색, 지역·고용 형태·마감 조건 필터 |
| `/jobs/[jobPostingId]` | 근무·지원 정보와 고용24·잡알리오·병원 채용 페이지 원문 링크 |
| `/bookmarks` | 로그인한 계정의 행사·채용 북마크 |
| `/about` | 서비스 소개, 정보 출처와 이용 문답 |
| `/submit-event` | 행사 제보 |

Google·Apple 로그인은 Firebase 인증과 듀잇 API를 사용합니다. 채용 정보는 고용24와 잡알리오에서 제공된 내용과 병원이 자체 채용 페이지에 공개한 공고(듀잇 서퍼가 수집)를 안내하며, 듀잇 웹에서 직접 지원을 완료하지는 않습니다. 상세 화면의 지원 버튼과 출처 문구는 API의 `sourceType`에 따라 바뀌고, 고용24 로고는 고용24 공고에만 표시합니다.

웹 분석은 `duty-it` Firebase 프로젝트에 등록된 웹 앱과 측정 ID `G-1XQ0L9EYBE`를 사용합니다. 설정은 `src/lib/firebase/config.ts`에서 관리하며, Firebase Analytics SDK를 화면의 hydration 이후에 불러옵니다. 브라우저에서 Analytics를 지원하지 않거나 초기화가 실패해도 화면 이용은 계속할 수 있습니다.

로그인한 회원의 서버 회원 번호를 문자열로 변환해 앱과 웹에서 동일한 Analytics `user_id`로 사용합니다. 최초 페이지의 로그인 세션도 반영하고, 계정 변경 시 ID를 교체하며 로그아웃·세션 만료 시 `null`로 지웁니다. 비회원에게 공통 ID를 부여하지 않으며 이메일·닉네임·Firebase 인증 토큰은 Analytics에 보내지 않습니다. Flutter 앱에도 같은 규칙이 적용된 버전을 배포해야 앱과 웹의 로그인 활동이 연결됩니다.

GA4 웹 스트림의 향상된 측정과 **브라우저 방문 기록 이벤트에 따른 페이지 변경**을 활성화했습니다. Next.js의 페이지 이동을 계속 집계하려면 이 설정을 유지하세요. 기존 `GA_ID` 환경 변수는 사용하지 않으므로 배포 환경에서 제거할 수 있습니다. 기존 듀잇-웹 속성은 과거 데이터 조회용으로 보관합니다.

### 행사 이미지 전송

홈·행사 목록·북마크·상세 포스터에서 사용하는 `EventThumbnail`은 허용된 `https://api.dutyit.net/uploads/` 이미지를 API 서버에서 직접 불러옵니다. `next/image`의 `unoptimized`를 적용해 OCI 웹 서버에서 행사 이미지를 다시 변환하지 않습니다. 로컬 UI 이미지의 최적화, 행사 이미지의 지연 로딩과 실패 시 대체 이미지는 유지합니다.

원본 파일을 전송하므로 API 이미지 서버의 전송량과 방문자가 받는 데이터는 늘 수 있습니다. 파일 크기를 줄이려면 업로드 서버에서 작은 썸네일을 미리 생성하고 별도 URL로 제공하세요.

## 운영 배포

운영 사이트는 OCI의 전용 systemd 서비스에서 실행합니다. GitHub Actions에서 검증한 ARM64 빌드를 자동으로 배포하고 Cloudflare Tunnel을 통해 제공합니다. 배포 확인과 복구 방법은 [운영 지침](ops/oci/README.md)에 있습니다.

## 로컬 실행

Node.js **22.23.4 이상인 22.x**와 npm, 접근 가능한 듀잇 API가 필요합니다. `.nvmrc`의 기준 버전은 22.23.4입니다.

```sh
git clone https://github.com/jungwuk-ryu/duty-it-web.git
cd duty-it-web
npm ci
```

프로젝트 루트에 `.env.local`을 만들고 다음 값을 설정합니다. 예시의 자리표시자는 실제 값으로 바꿔야 합니다.

```dotenv
API_BASE=https://<듀잇-API-호스트>/api
AUTH_SESSION_SECRET=<64자리-hex-난수>
```

`AUTH_SESSION_SECRET`은 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`로 생성할 수 있습니다. 이 값은 서버 비밀로 보관하고 `NEXT_PUBLIC_` 접두사를 붙이지 마세요. `.env.local`은 Git에 포함하지 않습니다.

```sh
npm run dev
```

이후 [http://localhost:3000](http://localhost:3000)에서 확인합니다. 배포용 빌드를 확인하려면 `npm run build` 후 `npm run start`를 실행합니다.

### 환경 변수

| 변수 | 용도 |
| --- | --- |
| `API_BASE` | 필수. 듀잇 API 주소이며 끝에 `/api`를 포함합니다. |
| `AUTH_SESSION_SECRET` | 로그인 사용 시 필수. 세션 쿠키 암호화용 64자리 hex 값입니다. 재배포·서버 인스턴스 간 같은 값을 유지합니다. |
| `AUTH_ORIGIN` | 선택. 프록시가 공개 origin을 보존하지 않을 때 실제 웹 origin을 지정합니다. |
| `SURFER_API_BASE` | 선택. Surfer 주소를 기본값 `https://surfer.dutyit.net`에서 변경할 때 사용합니다. |

Google Indexing API를 실제로 호출하는 운영 명령에는 별도로 `GOOGLE_INDEXING_ACCESS_TOKEN`이 필요합니다. 상세 설정은 아래 운영 문서를 참고하세요.

## 개발·검증 명령

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | Turbopack 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드와 TypeScript 검사 |
| `npm run start` | 빌드된 앱 실행 |
| `npm run lint` | ESLint 검사 |
| `npm test` | 인증·북마크·행사·채용·SEO 회귀 테스트 |
| `npm run seo:audit -- --base-url http://localhost:3000` | 실행 중인 로컬 사이트의 HTTP·메타데이터·사이트맵 표본 점검 |
| `npm run geo:audit -- --base-url http://localhost:3000` | OpenAI·Claude·Google·Bing 검색/방문 UA의 공개 HTML, robots와 개인 화면 noindex 점검 |
| `npm run seo:notify-jobs -- --url https://www.dutyit.net/jobs/6522` | 채용 URL의 Google Indexing API 전송 계획 확인. 실제 전송은 별도 `--publish`가 필요합니다. |

`seo:audit`는 실행 중인 사이트를 검사하므로 로컬에서 사용할 때는 먼저 빌드된 앱을 시작하세요. 검사 범위와 운영 전송 조건은 [SEO 운영 지침](docs/seo.md)에 있습니다.

## 코드와 운영 문서

- `src/app`: Next.js App Router 페이지와 API 경로
- `src/components`: 화면·카드·북마크 UI
- `src/lib`: 듀잇 API 조회, 데이터 스키마, 인증·북마크 상태, SEO 로직
- `scripts`: SEO 점검과 채용 색인 알림 명령
- [로그인·북마크 운영 지침](docs/auth-and-bookmarks.md): 세션 비밀, 인증 갱신, 북마크 동작
- [행사 내용 연동 지침](docs/event-content.md): Surfer 토큰과 선택적 행사 내용
- [인스타그램 게시물 행사 모음](docs/instagram-collection.md): DM으로 보내는 `/ig/` 모음, 검색 노출 차단, 상세 패널 hero 전환
- [새 행사 알림 운영 지침](docs/notifications.md): 행사 구독과 브라우저 푸시
- [SEO 운영 지침](docs/seo.md): canonical, 사이트맵, 구조화 데이터, 검색 점검
- [SEO 점검 기록](docs/seo-audit-2026-09-29.md): 운영 기준선과 로컬 검증 결과

배포 환경에서도 서버 환경 변수를 설정한 뒤 `npm run build`로 확인하세요. 실제 검색 색인과 노출 성과는 배포 후 검색 도구에서 별도로 확인해야 합니다.

### Node.js 보안 업데이트와 Vercel 배포

운영의 Node.js 22.x를 유지하며, [2026-10-21 Node.js 보안 공지](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)의 수정 버전인 22.23.4를 최소 기준으로 사용합니다. 서버의 외부 API `fetch`도 Brotli 응답을 디코딩할 수 있으므로 런타임 업데이트가 필요합니다.

`package.json`의 `engines.node`가 Vercel의 Node.js 메이저 버전을 선택합니다. [Vercel은 마이너·패치 버전을 관리](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)하므로 이 설정만으로 패치 적용을 보장하지 않습니다. 빌드 전과 Node 서버 시작 시 실제 버전을 검사해 기준보다 오래된 런타임은 중단하고, 통과한 버전은 `[node-security]`로 빌드·런타임 로그에 남깁니다. Preview에서 이 로그와 주요 경로의 정상 응답을 확인한 뒤 main에 머지하고 Production에서도 다시 확인하세요.
