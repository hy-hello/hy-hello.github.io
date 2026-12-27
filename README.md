# 김혜연의 프로필 사이트

[hy-hello.github.io/resume-hy-hello](https://hy-hello.github.io/resume-hy-hello/)의 소스 코드입니다.

## 폴더 구조

```
content/          사이트에 보이는 글 (영어·한국어)
  experience/       경력과 학력, 항목마다 파일 하나
  work/             작업, 항목마다 파일 하나
assets/           사이트가 불러오는 파일
  character/        캐릭터 Cream 3D 모델 (넓은 화면용, 휴대폰용)
  intro/            첫 장면의 사진과 그림
  trail/            휴대폰 산책로의 나무·꽃·돌탑·표지판
src/              화면을 만드는 코드
  App.jsx           페이지와 글 배치
  index.css         색, 글꼴, 배치
  scroll.js         스크롤 위치를 3D 장면에 전달
  content.js        content/ 폴더 읽기
  scene/            3D 장면: 캐릭터와 카메라(Scene3D.jsx), 떠다니는 도형(Floaters.jsx)
  intro/            첫 장면: 사진 → 그림 → 3D 캐릭터
  trail/            휴대폰 산책로: 길, 나무, 꽃밭, 표지판
sources/          사이트는 쓰지 않지만 에셋을 다시 만들 때 필요한 원본
  trail/            산책로 Blender 원본과 꽃밭 그림 굽는 도구
public/           그대로 복사되는 파일 (파비콘)
.github/          main에 합치면 사이트를 배포하는 설정
```

## 글 고치기

사이트에 보이는 글은 모두 [`content/`](content) 폴더에 있습니다. 영어(`en`)와 한국어(`ko`)를 함께 고칩니다.

| 위치 | 내용 |
|---|---|
| [`profile.json`](content/profile.json) | 이름, 한 줄 소개, 부제 |
| [`experience/`](content/experience) | 경력과 학력 (항목마다 파일 하나) |
| [`work/`](content/work) | 작업 (항목마다 파일 하나) |
| [`interests.json`](content/interests.json) | 관심사, 공부하는 것, 도구 |
| [`contact.json`](content/contact.json) | 연락처 안내 문구, 이메일, 링크 |
| [`labels.json`](content/labels.json) | 버튼과 제목 글씨 |

- 항목을 더할 때는 같은 폴더의 파일 하나를 복사해 `2026-08-ivi.json`처럼 `시작연월-이름` 형식으로 이름을 짓고 내용을 고칩니다. 지울 때는 파일을 지웁니다.
- 시작일(`start`)이 늦은 항목이 위에 나옵니다. 진행 중이면 `end`, 링크가 없으면 `link`에 `null`을 넣습니다.
- 경력의 세부 내용은 `points`에 한 줄씩 넣습니다. 불릿 없이 맨 앞에 둘 소개 한 줄은 `intro`에 넣습니다. 소제목 아래에 묶으려면 그 줄에 `items`를 더해 세부 줄을 넣습니다.
- 휴대폰에서는 경력마다 길가에 표지판이 하나씩 섭니다. `org`의 이름이 줄이지 않고 그대로 들어가고, 판 크기는 이름 길이에 맞춰 정해집니다. 경력 파일을 더하거나 지우면 표지판과 길 길이도 함께 바뀝니다.
- `main`에 합치면 몇 분 뒤 사이트에 반영됩니다. 내 컴퓨터에서 먼저 보려면 `npm ci` 후 `npm run dev`를 실행합니다.

## 캐릭터

- 캐릭터 Cream의 모델은 [`assets/character/`](assets/character)에 있습니다. 넓은 화면은 원본 그대로인 `cream.glb`(C1 버전)를 씁니다.
- 휴대폰·태블릿은 이미지를 줄이고 압축한 `cream-mobile.glb`를 씁니다. 이 파일에는 같은 점을 쓰는 가벼운 모양 `CreamFar`(면 75,499개 중 44,330개, 얼굴은 그대로)가 하나 더 들어 있고, 사진에서 나와 걷기 시작해 작게 보일 때부터 씁니다(`src/scene/Scene3D.jsx`의 `SMALL_FROM`). 모델을 바꾸면 이 파일도 다시 만듭니다. `CreamFar`는 없어도 됩니다.
- 모델과 함께 받은 미리보기 그림·영상과 보기용 파일은 사이트에 쓰지 않아 저장소에서 뺐습니다. 필요하면 태그 `v6-before-tidy`의 `assets/models/hannah-image/`에서 꺼낼 수 있습니다.

## 휴대폰 산책로

- 휴대폰의 글 카드는 브라우저가 직접 스크롤합니다. 자바스크립트로 옮기면 3D가 늦을 때마다 글도 끊기므로 그렇게 바꾸지 않습니다. 카드가 제자리에 오면 3D 화면이 위쪽 띠만 남기고 카드 앞으로 나옵니다([`src/App.jsx`](src/App.jsx)의 `layer`).
- 휴대폰에서 캐릭터가 걷는 길의 나무·꽃·돌탑은 [`assets/trail/`](assets/trail)에 있습니다. 출처와 고치는 방법은 원본과 함께 [`sources/trail/`](sources/trail)에 적었습니다. 넓은 화면은 이 파일을 불러오지 않습니다.
- 나무의 수는 [`src/trail/Grove.jsx`](src/trail/Grove.jsx), 꽃과 풀의 수는 [`src/trail/flowerbeds.js`](src/trail/flowerbeds.js) 위쪽 숫자로, 제자리걸음과 가장 빠른 걸음의 속도는 [`src/scene/Scene3D.jsx`](src/scene/Scene3D.jsx)의 `CADENCE`로 맞춥니다.
- 휴대폰에서 캐릭터는 정해진 길 하나를 걷습니다. 스크롤을 내리면 앞으로, 올리면 되감기처럼 뒤로 걷고, 멈추면 제자리걸음을 합니다. 표지판 자리와 간격은 [`src/trail/trail.js`](src/trail/trail.js)에서, 표지판의 크기와 글씨는 [`src/trail/Signs.jsx`](src/trail/Signs.jsx)에서 고칩니다.

## 첫 장면

- 처음 스크롤하는 동안 사진이 캐릭터 그림으로 바뀌고, 3D 캐릭터가 액자 밖으로 튀어나옵니다. 순서와 속도는 [`src/intro/introState.js`](src/intro/introState.js) 위쪽 숫자로, 스크롤 길이는 [`src/index.css`](src/index.css)의 `.opening` 높이로 고칩니다.
- 그림 파일은 [`assets/intro/`](assets/intro)에 있습니다. `photo.webp`(사진), `toon.webp`(캐릭터 그림), `toon-back.webp`(인물을 뺀 배경), `toon-mask.webp`(인물 영역), `morph.json`(사진과 그림의 눈·코·입 위치를 잇는 표)입니다. 사진이나 그림을 바꾸면 다섯 파일을 함께 다시 만들어야 합니다.
- 휴대폰에서는 이어서 사진 속 숲길을 걷습니다. 구간마다 카메라 위치는 [`src/scene/Scene3D.jsx`](src/scene/Scene3D.jsx)의 `narrowKeys`, 카메라 방향과 표지판 자리는 [`src/trail/trail.js`](src/trail/trail.js), 길은 [`src/trail/Road.jsx`](src/trail/Road.jsx), 자작나무와 돌탑은 [`src/trail/Grove.jsx`](src/trail/Grove.jsx), 꽃과 풀은 [`src/trail/flowerbeds.js`](src/trail/flowerbeds.js)에서 고칩니다.
- WebGL이 없으면 이 장면을 건너뜁니다. 기기에서 '동작 줄이기'를 켜도 이 장면과 카메라 움직임은 모두 그대로 나옵니다.

## 글꼴과 참고

- 글꼴 Cormorant Upright(Copyright The Cormorant Project Authors)와 Gowun Batang(Copyright The Gowun Batang Project Authors)은 `@fontsource` 패키지로 사이트에 포함되며 SIL Open Font License 1.1을 따릅니다.
- 화면 구성과 움직임은 Sen Zheng의 3D 이력서(https://about.senbuzy.com/)를 참고해 새로 만들었습니다. 그 프로젝트의 코드, 모델, 글, 이미지는 쓰지 않았습니다.
