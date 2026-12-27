# 산책로 에셋 원본 (휴대폰 화면)

휴대폰 화면에서 캐릭터가 걷는 길 주변의 에셋을 고치고 다시 만드는 원본입니다. 사이트는 이 폴더를 불러오지 않습니다. 완성본 [`assets/trail/road-kit.glb`](../../assets/trail/road-kit.glb)와 [`assets/trail/meadow.webp`](../../assets/trail/meadow.webp)를 [`src/trail/kit.js`](../../src/trail/kit.js)가 불러오고, [`src/trail/Grove.jsx`](../../src/trail/Grove.jsx)가 나무와 돌탑을, [`src/trail/Meadow.jsx`](../../src/trail/Meadow.jsx)가 꽃밭을, [`src/trail/Signs.jsx`](../../src/trail/Signs.jsx)가 표지판을 세웁니다. 나무 데크 길은 모델이 아니라 [`src/trail/Road.jsx`](../../src/trail/Road.jsx)가 그립니다.

| 이름 | 내용 | 출처 |
|---|---|---|
| `birchA`~`birchD` (`_bark`, `_leaf`) | 곧은 자작나무 4종 | 줄기와 가지는 직접 제작. 잎 뭉치와 껍질·잎 그림은 Quaternius [Textured LowPoly Trees](https://quaternius.itch.io/textured-lowpoly-trees)의 Birch(CC0)를 연한 색으로 고침 |
| `pebble` | 잔돌 | 직접 제작 |
| `sign_*` | 큰 이정표: 갈색 각목 기둥, 밑동의 돌과 풀, 판 (구역 4개) | 직접 제작 |
| `stake_*` | 작은 표지판: 갈색 각목 기둥, 밑동의 돌과 풀, 판 (경력마다 하나) | 직접 제작 |
| `tower` | 돌탑. 돌 약 350개를 쌓은 원본(`tower_stones`, 면 10,619개)을 면 1,499개와 그림 한 장으로 구움. 빛도 그림에 들어 있음 | 직접 제작 (첫 장면 사진의 돌탑) |

`meadow.webp`에는 수선화 2종, 들꽃 4색, 풀을 4칸씩 구워 두었습니다. 꽃밭의 식물은 모두 이 그림을 붙인 판입니다. 원본 모양은 `plants.glb`에 있고, 사이트는 이 파일을 불러오지 않습니다.

무엇을 굽고 무엇을 입체로 둘지는 GPU 시간을 재서 정했습니다. 꽃은 판이 입체보다 4~6배 가볍습니다. 나무는 판이 화면을 넓게 겹쳐 덮어서 오히려 약 2.7배 무거우므로 입체로 둡니다.

## 고치기

1. Blender 5.3 이상에서 `road-kit.blend`를 열고 `RoadAssets` 장면의 `RoadKit` 모음을 고칩니다.
2. 이름은 그대로 두고, 바닥은 z = 0에, 나무와 돌탑의 키는 약 1에 맞춥니다. 실제 크기는 `Grove.jsx`에서 정합니다. 사이트는 모양만 읽으므로 물체가 놓인 자리는 상관없습니다.
3. 표지판 판(`_board`)의 앞면에는 사이트가 그림을 입힙니다. UV는 세로 0.25~1이 앞면, 0~0.25가 옆면과 뒷면입니다. 작은 판은 사이트가 이름 길이에 맞춰 늘립니다. 판의 크기를 바꾸면 `src/Signs.jsx`의 `BIG`과 `KIT`도 맞춥니다.
4. `RoadKit`만 선택해 GLB로 내보냅니다. 완성본은 `assets/trail/road-kit.glb`에 둡니다. Vertex Color는 Active로 둡니다.
5. glTF-Transform으로 줄입니다. 위치(POSITION)는 양자화하지 않고, 그림은 512 WebP(돌탑은 1024×512), 압축은 meshopt를 씁니다.
6. 구운 것의 원본은 `RoadKitSources` 모음에 있습니다. 꽃이나 풀을 고치면 그 네 개만 골라 `plants.glb`로 내보낸 뒤, `npm run dev`를 켠 채 Chrome에서 `/sources/trail/bake-meadow.html`을 열고 버튼을 눌러 `meadow.webp`를 새로 만들고 `assets/trail/`에 둡니다. 돌탑을 고치면 `tower`의 그림도 다시 구워야 합니다.
