import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RotatingRenju, SIZE } from "./game.js";

// -------------------------
// ゲーム本体
// -------------------------

const game = new RotatingRenju();

const container = document.getElementById("game-container");
const statusElement = document.getElementById("game-status");
const messageElement = document.getElementById("message");

const dropButton = document.getElementById("drop-button");
const dropGrid = document.getElementById("drop-grid");
const positionGuide = document.getElementById("position-guide");
const selectedPositionElement =
  document.getElementById("selected-position");

const resetViewButton =
  document.getElementById("reset-view-button");

let selectedPosition = null;

// -------------------------
// Three.js 基本設定
// -------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202431);

const camera = new THREE.PerspectiveCamera(
  45,
  container.clientWidth / container.clientHeight,
  0.1,
  100
);

camera.position.set(0, 10, 14);

const renderer = new THREE.WebGLRenderer({
  antialias: true
});

renderer.setSize(
  container.clientWidth,
  container.clientHeight
);

renderer.setPixelRatio(
  Math.min(window.devicePixelRatio, 2)
);

container.appendChild(renderer.domElement);

// -------------------------
// カメラ操作
// -------------------------

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.target.set(0, 0, 0);
controls.minDistance = 7;
controls.maxDistance = 25;

// この位置を視点リセットの基準にする
controls.saveState();

// -------------------------
// 視点リセット
// -------------------------

resetViewButton.addEventListener("click", () => {
  controls.reset();
});

// -------------------------
// ライト
// -------------------------

scene.add(
  new THREE.AmbientLight(0xffffff, 1.5)
);

const directionalLight = new THREE.DirectionalLight(
  0xffffff,
  2
);

directionalLight.position.set(5, 10, 7);
scene.add(directionalLight);

// -------------------------
// 盤面グループ
// -------------------------

const boardGroup = new THREE.Group();
scene.add(boardGroup);

// -------------------------
// 立方体の方向を示す軸
// -------------------------

const axisOrigin = new THREE.Vector3(-2.7, -2.7, -2.7);
const axisLength = 1.5;

function addAxisArrow(direction, color) {
  const arrow = new THREE.ArrowHelper(
    direction,
    axisOrigin,
    axisLength,
    color,
    0.3,
    0.15
  );

  // 格子の裏側に回っても見えるようにする
  arrow.line.material.depthTest = false;
  arrow.line.material.depthWrite = false;
  arrow.line.renderOrder = 10;

  arrow.cone.material.depthTest = false;
  arrow.cone.material.depthWrite = false;
  arrow.cone.renderOrder = 10;

  boardGroup.add(arrow);
}

// 論理X軸：赤
addAxisArrow(
  new THREE.Vector3(1, 0, 0),
  0xff5555
);

// 論理Y軸：緑
addAxisArrow(
  new THREE.Vector3(0, 0, 1),
  0x55dd88
);

// 論理Z軸：青
addAxisArrow(
  new THREE.Vector3(0, 1, 0),
  0x5599ff
);

const ballGroup = new THREE.Group();
boardGroup.add(ballGroup);

// 投入位置番号の表示グループ
const dropLabelGroup = new THREE.Group();
boardGroup.add(dropLabelGroup);

const dropLabels = [];

// -------------------------
// 格子の作成
// -------------------------

const gridMaterial = new THREE.LineBasicMaterial({
  color: 0x718096
});

const outerMaterial = new THREE.LineBasicMaterial({
  color: 0xffffff
});

function addLine(start, end, material) {
  // 論理座標 (X,Y,Z) をThree.js座標 (X,Z,Y) に変換
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(start[0], start[2], start[1]),
    new THREE.Vector3(end[0], end[2], end[1])
  ]);

  const line = new THREE.Line(geometry, material);
  boardGroup.add(line);
}

// X方向
for (let y = 0; y <= SIZE; y++) {
  for (let z = 0; z <= SIZE; z++) {
    const material =
      y === 0 || y === SIZE ||
      z === 0 || z === SIZE
        ? outerMaterial
        : gridMaterial;

    addLine(
      [-3, y - 3, z - 3],
      [3, y - 3, z - 3],
      material
    );
  }
}

// Y方向
for (let x = 0; x <= SIZE; x++) {
  for (let z = 0; z <= SIZE; z++) {
    const material =
      x === 0 || x === SIZE ||
      z === 0 || z === SIZE
        ? outerMaterial
        : gridMaterial;

    addLine(
      [x - 3, -3, z - 3],
      [x - 3, 3, z - 3],
      material
    );
  }
}

// Z方向
for (let x = 0; x <= SIZE; x++) {
  for (let y = 0; y <= SIZE; y++) {
    const material =
      x === 0 || x === SIZE ||
      y === 0 || y === SIZE
        ? outerMaterial
        : gridMaterial;

    addLine(
      [x - 3, y - 3, -3],
      [x - 3, y - 3, 3],
      material
    );
  }
}

// -------------------------
// 球の設定
// -------------------------

const ballGeometry = new THREE.SphereGeometry(
  0.38,
  32,
  32
);

const playerMaterials = {
  1: new THREE.MeshStandardMaterial({
    color: 0x3182ce,
    roughness: 0.3
  }),

  2: new THREE.MeshStandardMaterial({
    color: 0xed8936,
    roughness: 0.3
  })
};

// -------------------------
// ゲーム盤面を3D表示
// -------------------------

function updateBalls() {
  // 古い球を削除
  while (ballGroup.children.length > 0) {
    ballGroup.remove(ballGroup.children[0]);
  }

  // game.js の盤面を読み取る
  for (let z = 0; z < SIZE; z++) {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const player = game.board[z][y][x];

        if (player === null) {
          continue;
        }

        const ball = new THREE.Mesh(
          ballGeometry,
          playerMaterials[player]
        );

        ball.position.set(
          x - 2.5,
          z - 2.5,
          y - 2.5
        );

        ballGroup.add(ball);
      }
    }
  }
}

// -------------------------
// 立方体の向きを3D表示に反映
// -------------------------

function updateOrientation() {
  const O = game.orientation;

  // 論理座標からThree.js座標への変換
  function logicalToThree(v) {
    return new THREE.Vector3(v.x, v.z, v.y);
  }

  function multiplyVector(matrix, v) {
    return {
      x: matrix[0][0] * v.x +
         matrix[0][1] * v.y +
         matrix[0][2] * v.z,

      y: matrix[1][0] * v.x +
         matrix[1][1] * v.y +
         matrix[1][2] * v.z,

      z: matrix[2][0] * v.x +
         matrix[2][1] * v.y +
         matrix[2][2] * v.z
    };
  }

  // Three.jsのX軸は論理X軸
  const xAxis = logicalToThree(
    multiplyVector(O, { x: 1, y: 0, z: 0 })
  );

  // Three.jsのY軸は論理Z軸
  const yAxis = logicalToThree(
    multiplyVector(O, { x: 0, y: 0, z: 1 })
  );

  // Three.jsのZ軸は論理Y軸
  const zAxis = logicalToThree(
    multiplyVector(O, { x: 0, y: 1, z: 0 })
  );

  const matrix = new THREE.Matrix4();

  matrix.set(
    xAxis.x, yAxis.x, zAxis.x, 0,
    xAxis.y, yAxis.y, zAxis.y, 0,
    xAxis.z, yAxis.z, zAxis.z, 0,
    0,       0,       0,       1
  );

  boardGroup.matrix.copy(matrix);
  boardGroup.matrixAutoUpdate = false;
}

// -------------------------
// 3D投入位置番号の作成
// -------------------------

function createDropLabels() {
  while (dropLabelGroup.children.length > 0) {
    const sprite = dropLabelGroup.children[0];
    dropLabelGroup.remove(sprite);

    sprite.material.map?.dispose();
    sprite.material.dispose();
  }

  dropLabels.length = 0;

  for (let i = 0; i < SIZE * SIZE; i++) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });

    const sprite = new THREE.Sprite(material);

    sprite.scale.set(0.65, 0.65, 1);
    sprite.userData.number = i + 1;

    dropLabelGroup.add(sprite);
    dropLabels.push(sprite);
  }
}

// -------------------------
// 投入位置番号の更新
// -------------------------

function updateDropLabels() {
  const gravity = game.gravity;

  let outward;

  if (gravity.x !== 0) {
    outward = new THREE.Vector3(
      -gravity.x, 0, 0
    );
  } else if (gravity.y !== 0) {
    outward = new THREE.Vector3(
      0, 0, -gravity.y
    );
  } else {
    outward = new THREE.Vector3(
      0, -gravity.z, 0
    );
  }

  for (let i = 0; i < dropLabels.length; i++) {
    const sprite = dropLabels[i];

    const row = Math.floor(i / SIZE);
    const col = i % SIZE;

    const a = col;
    const b = SIZE - 1 - row;

    const positions = game.getLinePositions(a, b);
    const entry = positions[0];

    const blocked = game.getCell(entry) !== null;

    const selected =
      selectedPosition &&
      selectedPosition.a === a &&
      selectedPosition.b === b;

    sprite.position.set(
      entry.x - 2.5,
      entry.z - 2.5,
      entry.y - 2.5
    );

    sprite.position.addScaledVector(outward, 0.55);

    const canvas = sprite.material.map.image;
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, 256, 256);

    ctx.beginPath();
    ctx.arc(128, 128, 116, 0, Math.PI * 2);

    ctx.fillStyle = blocked
      ? "rgba(80,80,80,0.65)"
      : selected
        ? "#2563eb"
        : "#111827";

    ctx.fill();

    ctx.strokeStyle = blocked
      ? "#777777"
      : "#ffffff";

    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.fillStyle = blocked ? "#aaaaaa" : "#ffffff";
    ctx.font = "bold 112px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(String(i + 1), 128, 132);

    sprite.material.map.needsUpdate = true;

    sprite.userData.disabled =
      blocked ||
      game.gameOver ||
      game.turnActions.drop;

    sprite.renderOrder = 20;
  }
}

// -------------------------
// 3D番号のクリック判定
// -------------------------

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener("click", event => {
  const rect = renderer.domElement.getBoundingClientRect();

  pointer.x =
    ((event.clientX - rect.left) / rect.width) * 2 - 1;

  pointer.y =
    -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  const hits = raycaster.intersectObjects(dropLabels);

  if (hits.length === 0) {
    return;
  }

  const mesh = hits[0].object;

  if (mesh.userData.disabled) {
    return;
  }

  const number = mesh.userData.number;

  const row = Math.floor((number - 1) / SIZE);
  const col = (number - 1) % SIZE;

  selectedPosition = {
    a: col,
    b: SIZE - 1 - row
  };

  updateDropLabels();

  selectedPositionElement.textContent =
    `選択中：${number}番`;

  dropButton.disabled = false;
});

// -------------------------
// 投入位置の座標軸表示
// -------------------------

function updatePositionLabels() {
  const gravity = game.gravity;

  let axisA;
  let axisB;

  if (gravity.x !== 0) {
    axisA = "Y";
    axisB = "Z";
  } else if (gravity.y !== 0) {
    axisA = "X";
    axisB = "Z";
  } else {
    axisA = "X";
    axisB = "Y";
  }

  labelA.textContent = `A（${axisA}軸）`;
  labelB.textContent = `B（${axisB}軸）`;

  positionGuide.textContent =
    `投入位置：${axisA}軸と${axisB}軸の座標を指定します。`;
}

// -------------------------
// 投入位置選択UI
// -------------------------

function getAxisLabels() {
  const gravity = game.gravity;

  if (gravity.x !== 0) {
    return { a: "Y", b: "Z" };
  }

  if (gravity.y !== 0) {
    return { a: "X", b: "Z" };
  }

  return { a: "X", b: "Y" };
}


function updateDropGrid() {
  updateDropLabels();

  if (selectedPosition) {
    const row = SIZE - 1 - selectedPosition.b;
    const col = selectedPosition.a;
    const number = row * SIZE + col + 1;

    selectedPositionElement.textContent =
      `選択中：${number}番`;
  } else {
    selectedPositionElement.textContent =
      "投入位置：未選択";
  }

  dropButton.disabled =
    game.gameOver ||
    game.turnActions.drop ||
    selectedPosition === null;
}

// -------------------------
// ゲーム状態の画面表示
// -------------------------

function updateStatus() {
  const state = game.getGameState();

  if (state.gameOver) {
    if (state.result.draw) {
      statusElement.textContent = "引き分け";
    } else {
      statusElement.textContent =
        `プレイヤー${state.result.winner}の勝利！`;
    }
  } else {
    statusElement.textContent =
      `プレイヤー${state.currentPlayer}の手番`;
  }

  // 使用済み操作ボタンを無効化
  document.querySelectorAll("[data-rotation]").forEach(button => {
    button.disabled =
      state.gameOver || state.rotationDone;
  });

  dropButton.disabled =
    state.gameOver || state.dropDone;

  updateDropGrid();
}

// -------------------------
// 表示をまとめて更新
// -------------------------

function refreshDisplay() {
  updateOrientation();
  updateBalls();
  updateStatus();
}

// -------------------------
// 回転ボタン
// -------------------------

document.querySelectorAll("[data-rotation]").forEach(button => {
  button.addEventListener("click", () => {
    const direction = button.dataset.rotation;

    const result = game.playRotation(direction);

    messageElement.textContent =
      result.success
        ? "立方体を回転しました"
        : result.message;

    refreshDisplay();
  });
});

// -------------------------
// 球の投入ボタン
// -------------------------

dropButton.addEventListener("click", () => {
  if (!selectedPosition) {
    return;
  }

  const result = game.playDrop(
    selectedPosition.a,
    selectedPosition.b
  );

  messageElement.textContent =
    result.success
      ? "球を投入しました"
      : result.message;

  if (result.success) {
    selectedPosition = null;
  }

  refreshDisplay();
});

// -------------------------
// 画面サイズ変更
// -------------------------

window.addEventListener("resize", () => {
  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
});

// -------------------------
// 初期表示
// -------------------------

createDropLabels();
refreshDisplay();

// -------------------------
// 描画ループ
// -------------------------

function animate() {
  requestAnimationFrame(animate);

  controls.update();
  renderer.render(scene, camera);
}

animate();