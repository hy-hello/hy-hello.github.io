# 김혜연의 개인 프로필 사이트

공개 주소는 `https://hy-hello.github.io`입니다. 다음 버전 v4(Cream 캐릭터, 떠다니는 파스텔 오브제 배경)는 `https://hy-hello.github.io/v4/`에서 볼 수 있습니다. v3(이전 캐릭터와 배경 시안 4개)는 태그 `v3-bg-drafts`로 보관하며, `v3` 브랜치가 남아 있는 동안 `/v3/`에서도 볼 수 있습니다.

## 내 컴퓨터에서 보기

Node.js와 npm이 설치된 컴퓨터에서 이 저장소 폴더를 열고 아래 명령을 실행합니다.

```sh
npm ci
npm run dev
```

터미널에 나온 주소를 엽니다. 주소 끝에 `?lang=ko`를 붙이면 한국어로 시작합니다. 오른쪽 위 버튼으로 선택한 언어는 다음 방문에도 유지됩니다. 서버를 종료하려면 터미널에서 Ctrl+C를 누릅니다.

## 글 수정하기

먼저 `profile-page/planning/content-draft.md`에서 공개할 문구를 검토합니다. 승인된 문구만 [데이터 폴더](src/data)의 해당 JSON 파일에 옮깁니다. 기존 항목의 형식을 따라 수정한 뒤 두 언어로 결과를 확인합니다.

| 수정할 내용 | 파일 |
|---|---|
| 이름, 소개, 연락처, 버튼과 제목 | [profile.json](src/data/profile.json) |
| 경력과 학력 | [timeline.json](src/data/timeline.json) |
| 프로젝트 | [projects.json](src/data/projects.json) |
| 관심사, 공부하는 내용, 도구 | [interests.json](src/data/interests.json) |

새 프로젝트는 목록 맨 앞에 넣습니다. 진행 중이면 `end`에 `null`을 넣습니다. 링크가 없으면 `link`에 `null`을 넣습니다.

## 변경 확인하기

- `npm run lint`로 코드 오류를 검사합니다.
- `npm run build`로 배포용 파일을 만듭니다.
- `npm run preview`로 빌드 결과를 내 컴퓨터에서 확인합니다. 이 과정에서 사이트가 공개되지는 않습니다.

## 기획과 시안

최신 기획서는 작업 폴더의 `profile-page/planning/SPEC.md`입니다. 이 저장소만 받은 경우 [구현 요약](SPEC.md)을 참고하세요. 기능을 완성하면 [PR을 만들고 병합 전에 사용자에게 확인합니다](CLAUDE.md#기능별-pr과-병합). `main`, `v3`, `v4`에 푸시하거나 PR을 병합하면 GitHub Actions가 사이트를 다시 만들어 몇 분 뒤 공개 주소에 반영합니다. 진행 상황은 저장소의 Actions 탭에서 볼 수 있습니다.

`v4` 브랜치의 캐릭터 Cream(가방 없는 버전)은 원본 폴더 그대로 `assets/characters/cream-nobag/`에 있습니다. 사이트는 이 폴더의 `Cream-NoBag.glb`(모델, 텍스처, Idle·Walk 동작)를 불러오고(휴대폰은 이미지만 줄여 새로 만든 `Cream-NoBag-mobile.glb`), 나머지 파일(설명서 `README.txt`, 미리보기 영상·그림, 연결 예제 `Cream-NoBag.mjs`·`index.html`)은 참고용입니다. 개발 서버를 켠 상태에서 `/assets/characters/cream-nobag/index.html`을 열면 원래 예제 화면도 볼 수 있습니다.

이전 3D 시안은 별도 파일 `profile-page/planning/references/character-glb-compare.html`을 더블클릭해 비교합니다. 시안 파일은 이 저장소에 포함되지 않으며 2D 사이트 실행에도 필요하지 않습니다.
