Cream  |  가방 없는 C1 버전 · 스크롤 캐릭터 사용 안내

원본 파일  20261221212956_8cb82d97.zip
웹 모델  75,499개 삼각형 · 61개 뼈 · 4K 기본 색상 텍스처
Idle-compare.png와 Walk-compare.mp4의 왼쪽은 이전 자세, 오른쪽은 C1 자세입니다.
대기할 때는 양발을 나란히 놓고 어깨에 힘을 뺀 채 손을 허벅지 옆에 둡니다.
눈가와 눈썹의 형태를 살리고 머리 외곽과 옷, 몸통의 삼각형 수를 줄였습니다.
C1의 팔 간격에 맞춰 걸을 때도 팔꿈치를 몸 가까이 두었습니다.
팔을 앞뒤로 흔들 때 소매 안쪽이 재킷 옆면과 약간 겹칠 수 있습니다.
재킷 앞뒤, 소매, 바지 밑단과 뒷머리에 보조 뼈 10개를 넣었습니다.
관절에 기록된 움직임을 재생하므로 웹에서는 별도 물리 엔진이 필요하지 않습니다.
걷는 동안 골반을 평균 약 2cm 높이고 상체와 목의 앞쪽 기울기를 줄였습니다.
두 애니메이션은 같은 뼈대를 사용합니다. 전환 중에도 캐릭터는 그대로 유지됩니다.

1. 먼저 보기

오른쪽 위 버튼으로 옆모습, 드론, 정면 시점을 차례대로 바꿀 수 있습니다.

압축을 풀고 Walk-preview.mp4를 열면 걸음과 손가락 동작을 볼 수 있습니다.
Idle-preview.png는 양발을 바닥에 둔 대기 자세입니다. 두 파일은 오프라인에서도 열립니다.

2. 브라우저에서 스크롤 테스트하기

Python 3가 설치된 Mac에서는 터미널에 cd와 공백을 입력하고 압축을 푼
Cream-C1 폴더를 터미널로 끌어온 뒤 Enter를 누르세요.
이후 다음 명령을 실행하세요.

python3 -m http.server 8000 --bind 127.0.0.1

Chrome이나 Safari에서 http://127.0.0.1:8000/ 을 여세요.
테스트가 끝나면 터미널에서 Control + C를 눌러 종료합니다.
VS Code에서는 Live Server로 index.html을 열어도 됩니다.

예제는 Three.js 0.172.0을 jsDelivr에서 불러오므로 인터넷과 WebGL 2가 필요합니다.
index.html을 더블 클릭하면 브라우저의 로컬 파일 제한으로 모델이 로드되지 않습니다.
모델과 코드는 같은 폴더에 두고 파일 이름의 대소문자를 유지하세요.

3. 동작 확인

처음에는 4초 주기의 Idle이 재생됩니다. 천천히 아래로 스크롤하면
1초 주기의 Walk로 전환합니다. 스크롤을 멈추면 0.14초 뒤부터
약 0.32초 동안 양발을 딛는 자세로 돌아갑니다. 위로 스크롤할 때는 걷지 않습니다.
시점을 바꿔 가며 확인하세요.
기기에서 동작 줄이기를 켜면 걷기를 생략합니다.

4. 웹사이트에 넣기

필수 파일은 Cream-C1.glb와 Cream-C1.mjs입니다.
GLB 안에 모델, 텍스처, 뼈대 61개, Idle과 Walk가 들어 있습니다.
스크롤 감지와 동작 전환은 MJS가 담당합니다. GLB만 올리면 스크롤에 반응하지 않습니다.
기존 Three.js 프로젝트에서는 아래 코드를 참고하세요.
scene은 이미 만든 Three.js 장면이며 조명과 카메라가 필요합니다.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attachScrollWalk } from './Cream-C1.mjs';

const gltf = await new GLTFLoader().loadAsync(
  new URL('./Cream-C1.glb', import.meta.url).href
);
scene.add(gltf.scene);
const avatar = attachScrollWalk(THREE, gltf);

기존 렌더 루프에서 그리기 직전에 avatar.update(deltaSeconds)를 호출하세요.
deltaSeconds는 프레임 간 시간 차이를 초 단위로 전달합니다.
페이지가 닫히거나 컴포넌트가 제거될 때 avatar.dispose()를 호출하세요.
같은 캐릭터에 AnimationMixer를 하나 더 만들면 동작이 충돌할 수 있습니다.

5. 원하는 연출로 바꾸기

기본은 제자리 걷기입니다. 별도 스크롤 영역을 쓰는 사이트라면
attachScrollWalk(THREE, gltf, { scroller: document.querySelector('.scroll-area') })
처럼 실제로 스크롤되는 요소를 지정하세요.

화면 오른쪽으로 이동시키려면 위의 const avatar 줄을 아래 두 줄로 바꾸세요.

gltf.scene.rotation.y = Math.PI / 2;
const avatar = attachScrollWalk(THREE, gltf, { travel: 1.2 });

travel은 페이지 전체 길이를 스크롤했을 때 모델의 로컬 Z축으로 이동할 거리입니다.
카메라에 출발점과 도착점이 모두 들어오도록 구도를 조정하세요.
위로 올리면 위치도 되돌아갑니다. 이동은 페이지 진행률을 따르므로
빠른 스크롤에서는 발걸음과 이동 거리가 정확히 일치하지 않을 수 있습니다.


6. Blender에서 편집하기

별도 제공하는 Cream-C1.blend는 웹 모델과 같은 메시와 원본 4K 재질을 포함한 편집용 파일로 웹 배포에는 필요 없습니다.
Blender 5.3에서 열면 Idle이 선택되어 있습니다. Space로 재생합니다.
아마추어를 선택하고 Dope Sheet의 Action Editor에서 Idle과 Walk를 바꿀 수 있습니다.
30fps 기준 Idle은 1~120프레임, Walk는 1~30프레임입니다.