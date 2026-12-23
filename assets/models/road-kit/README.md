# 산책로 에셋 (휴대폰 화면)

휴대폰 화면에서 캐릭터가 걷는 길 주변의 에셋입니다. `road-kit.glb`를 [`src/kit.js`](../../../src/kit.js)가 불러오고, [`src/Grove.jsx`](../../../src/Grove.jsx)가 나무·꽃·돌탑을, [`src/Signs.jsx`](../../../src/Signs.jsx)가 표지판을 세웁니다. 나무 데크 길은 모델이 아니라 [`src/Road.jsx`](../../../src/Road.jsx)가 그립니다.

| 이름 | 내용 | 출처 |
|---|---|---|
| `birchA`~`birchD` (`_bark`, `_leaf`) | 곧은 자작나무 4종 | 줄기와 가지는 직접 제작. 잎 뭉치와 껍질·잎 그림은 Quaternius [Textured LowPoly Trees](https://quaternius.itch.io/textured-lowpoly-trees)의 Birch(CC0)를 연한 색으로 고침 |
| `daffodil_yellow`, `daffodil_pale` | 수선화 2종. `_far`는 멀리 심는 가벼운 모양 | 직접 제작 |
| `wildflower` | 작은 들꽃 다발. 흰 꽃잎 색은 사이트가 정함 | 직접 제작 |
| `grass`, `pebble` | 풀, 잔돌 | 직접 제작 |
| `sign_*` | 큰 이정표: 갈색 각목 기둥, 밑동의 돌과 풀, 판 (구역 4개) | 직접 제작 |
| `stake_*` | 작은 표지판: 갈색 각목 기둥, 밑동의 돌과 풀, 판 (경력마다 하나) | 직접 제작 |
| `tower` | 돌탑. 돌끼리 맞물려 있고, 바깥에서 보이지 않는 면은 지움 | 직접 제작 (첫 장면 사진의 돌탑) |

## 고치기

1. Blender 5.3 이상에서 `road-kit.blend`를 열고 `RoadAssets` 장면의 `RoadKit` 모음을 고칩니다.
2. 이름은 그대로 두고, 바닥은 z = 0에, 식물과 돌탑의 키는 약 1에 맞춥니다. 실제 크기는 `Grove.jsx`에서 정합니다. 사이트는 모양만 읽으므로 물체가 놓인 자리는 상관없습니다.
3. 표지판 판(`_board`)의 앞면에는 사이트가 그림을 입힙니다. UV는 세로 0.25~1이 앞면, 0~0.25가 옆면과 뒷면입니다. 작은 판은 사이트가 이름 길이에 맞춰 늘립니다. 판의 크기를 바꾸면 `src/Signs.jsx`의 `BIG`과 `KIT`도 맞춥니다.
4. `RoadKit`만 선택해 GLB로 내보냅니다. Vertex Color는 Active로 둡니다.
5. glTF-Transform으로 줄입니다. 위치(POSITION)는 양자화하지 않고, 그림은 512 WebP, 압축은 meshopt를 씁니다.
