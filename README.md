# 김혜연의 프로필 사이트

https://hy-hello.github.io

3D 캐릭터 Cream이 서 있는 한 페이지짜리 이력 사이트입니다. 영어가 기본이며 오른쪽 위 버튼으로 한국어로 바꿀 수 있습니다.

## 폴더 구조

```
.github/workflows/pages.yml   main에 올리면 사이트를 다시 만들어 공개
assets/models/                캐릭터 모델 (cream.glb, 휴대폰·태블릿용 cream-mobile.glb)
public/favicon.svg            브라우저 탭 아이콘
src/
  data/                       사이트에 보이는 글 (영어 en, 한국어 ko)
  App.jsx                     화면 구성
  index.css                   글꼴, 색, 배치
  Scene3D.jsx                 캐릭터와 카메라
  Floaters.jsx                떠다니는 배경 오브제
  scroll.js                   스크롤 위치 계산
  main.jsx                    시작 파일
index.html                    페이지 제목과 설명
package.json                  사용하는 프로그램 목록과 실행 명령
```

## 글 고치기

`src/data/`의 파일에서 `en`과 `ko`를 함께 고칩니다.

| 고칠 내용 | 파일 |
|---|---|
| 이름, 소개, 연락처, 버튼과 제목 | [profile.json](src/data/profile.json) |
| 경력과 학력 | [timeline.json](src/data/timeline.json) |
| 프로젝트 | [projects.json](src/data/projects.json) |
| 관심사, 공부하는 내용, 도구 | [interests.json](src/data/interests.json) |

새 프로젝트는 목록 맨 앞에 넣습니다. 진행 중이면 `end`에, 링크가 없으면 `link`에 `null`을 넣습니다.

## 내 컴퓨터에서 확인하기

Node.js가 설치된 컴퓨터의 터미널에서 이 폴더로 이동한 뒤 실행합니다.

```sh
npm ci          # 처음 한 번
npm run dev     # 터미널에 나온 주소를 열기 (끝에 ?lang=ko를 붙이면 한국어)
npm run lint    # 코드 오류 검사
npm run build   # 공개용 파일 만들기
```

## 공개하기

`main`에 바로 올리지 않고, 짧은 브랜치에서 고친 뒤 PR로 합칩니다. 합치면 GitHub Actions가 사이트를 다시 만들어 몇 분 뒤 위 주소에 반영합니다. 진행 상황은 저장소의 Actions 탭에서 볼 수 있습니다. 지난 버전은 태그 `v1-m5-character3`, `v2-scroll-camera`, `v3-bg-drafts`, `v4-cream-floaters`로 남아 있습니다.

## 글꼴과 참고

- 글꼴 Cormorant Upright(Copyright The Cormorant Project Authors)와 Gowun Batang(Copyright The Gowun Batang Project Authors)은 `@fontsource` 패키지로 사이트에 포함되며 SIL Open Font License 1.1을 따릅니다.
- 화면 구성과 움직임은 Sen Zheng의 3D 이력서(https://about.senbuzy.com/)를 참고해 새로 만들었습니다. 그 프로젝트의 코드, 모델, 글, 이미지는 쓰지 않았습니다.
