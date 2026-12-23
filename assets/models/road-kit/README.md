# 산책로 에셋 (휴대폰 화면)

휴대폰 화면에서 캐릭터가 걷는 길 주변의 에셋입니다. `road-kit.glb`를 [`src/Grove.jsx`](../../../src/Grove.jsx)가 불러와 심습니다. 나무 데크 길은 모델이 아니라 [`src/Road.jsx`](../../../src/Road.jsx)가 그립니다.

| 이름 | 내용 | 출처 |
|---|---|---|
| `birchA`~`birchD` (`_bark`, `_leaf`) | 자작나무 4종 | Quaternius [Textured LowPoly Trees](https://quaternius.itch.io/textured-lowpoly-trees)의 Birch 1, 2, 7, 10 (CC0). 줄기를 가늘게, 색을 연하게, 잎 음영을 부드럽게 고침 |
| `daffodil_yellow`, `daffodil_pale` | 수선화 2종 | 직접 제작 |
| `grass`, `pebble` | 풀, 잔돌 | 직접 제작 |
| `tower` | 돌탑 | 직접 제작 (첫 장면 사진의 돌탑) |

## 고치기

1. Blender 5.3 이상에서 `road-kit.blend`를 열고 `RoadAssets` 장면의 `RoadKit` 모음을 고칩니다.
2. 이름은 그대로 두고, 바닥은 z = 0에, 식물과 돌탑의 키는 약 1에 맞춥니다. 실제 크기는 `Grove.jsx`에서 정합니다. 사이트는 모양만 읽으므로 물체가 놓인 자리는 상관없습니다.
3. `RoadKit`만 선택해 GLB로 내보냅니다. Vertex Color는 Active로 둡니다.
4. glTF-Transform으로 줄입니다. 위치(POSITION)는 양자화하지 않고, 그림은 512 WebP, 압축은 meshopt를 씁니다.
