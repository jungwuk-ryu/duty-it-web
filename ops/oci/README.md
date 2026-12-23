# 듀잇 웹 배포

GitHub Actions의 [OCI web](../../.github/workflows/oci.yml)은 Node.js 24와 Ubuntu ARM64에서 테스트, 린트, 빌드, 기동 검사를 수행합니다. PR은 검사만 합니다. main에 푸시하거나 main에서 수동 실행한 경우에만 Node와 Next.js standalone 앱을 묶어 3일간 보관합니다. Vercel Git 자동 배포는 루트의 `vercel.json`에서 꺼 두었습니다.

OCI의 `duty-it-deploy.timer`가 약 2분마다 main의 커밋을 확인합니다. 현재 커밋과 일치하는 성공한 실행의 결과물만 받고, GitHub의 SHA-256과 대조한 후 권한이 제한된 계정으로 압축을 풉니다. 서버에 설치한 배포 도구와 유닛은 자동으로 교체하지 않습니다. GitHub에서 빌드에 성공해도 서버 배포가 끝나기까지 시간이 걸립니다.

## 확인

```sh
systemctl is-active duty-it-web.service duty-it-deploy.timer
sudo journalctl -u duty-it-deploy -u duty-it-web -n 40 --no-pager
readlink /opt/duty-it-web/current
curl -fsS -o /dev/null -H 'Host: www.dutyit.net' http://127.0.0.1:38210/about
curl -fsS -o /dev/null https://www.dutyit.net/events
curl -sSI 'https://dutyit.net/jobs?q=test'
```

배포를 바로 확인하려면 `sudo systemctl start duty-it-deploy.service`를 실행합니다. 빌드가 만료되었다면 main의 워크플로를 다시 실행합니다. GitHub 접속 장애는 실행 중인 앱에 영향을 주지 않습니다. 로그에 GitHub 인증 오류가 있으면 운영 계정에서 `gh auth status`를 확인합니다.

## 복구

새 버전의 `/about` 응답이 정상이어야 배포에 성공합니다. 실패하면 직전 빌드로 되돌아가고 자동 배포를 보류합니다. 배포 중에는 한 프로세스를 재시작하므로 잠깐 연결이 끊길 수 있습니다.

수동 복구가 필요하면 타이머를 멈추고 이미 진행 중인 배포가 끝났는지 확인합니다. 아래에서 SHA는 `releases`에 남아 있는 정상 빌드의 40자리 커밋입니다.

```sh
sudo systemctl stop duty-it-deploy.timer
systemctl status duty-it-deploy.service
ls -lt /opt/duty-it-web/releases
cd /opt/duty-it-web
sudo touch hold
test -x "releases/$SHA/node" && sudo ln -sT "releases/$SHA" .rollback && sudo mv -Tf .rollback current
sudo systemctl restart duty-it-web.service
```

정상 응답을 확인하고 main을 수정한 뒤 `sudo rm -f /opt/duty-it-web/hold`와 `sudo systemctl start duty-it-deploy.timer`로 재개합니다.

## 서버 구성

- 웹 프로세스는 로그인 권한이 없는 `dutyit-web` 계정으로 루프백에서만 수신합니다. Cloudflare Tunnel이 두 웹 호스트를 이 포트로 전달합니다. 루트 주소에서 www로 이동할 때 경로와 쿼리를 유지합니다.
- `/etc/duty-it-web/web.env`는 root 전용 0600 파일입니다. `API_BASE`, `AUTH_ORIGIN`, `AUTH_SESSION_SECRET`을 설정합니다. 세션 키는 처음 한 번만 생성하고 배포 후에도 보존합니다. GitHub와 빌드 결과물에 넣지 않습니다.
- Ubuntu 24.04, Python 3.12, curl, gh가 필요합니다. 배포 도구는 ubuntu 계정의 기존 GitHub CLI 인증을 사용합니다. 웹 프로세스에서는 홈 디렉터리에 접근할 수 없습니다.
- 검토한 `duty-it-deploy`는 root 소유 0755로 `/usr/local/sbin/`에, 유닛 파일은 root 소유 0644로 `/etc/systemd/system/`에 설치합니다. `/opt/duty-it-web/releases`는 root 소유입니다. 유닛 수정 후 `sudo systemctl daemon-reload`를 실행합니다.
- `duty-it-web.service`의 `MALLOC_*` 값은 공유 이미지(`/og/…`)를 그린 뒤 glibc가 붙잡고 있는 메모리를 돌려받기 위한 것입니다. 이미지 400장을 연달아 그렸을 때 최고 메모리가 970MB에서 454MB로 줄었습니다(2026-12-24, 운영과 같은 CPU·메모리 제한). 값이 없어도 `MemoryHigh` 안에서 동작합니다.
