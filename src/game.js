
export const SIZE = 6;

export class RotatingRenju {
  constructor() {
    // board[z][y][x]
    this.board = this.createBoard();

    // 初期重力：下方向
    this.gravity = { x: 0, y: 0, z: -1 };

    // 立方体の初期向き
    this.orientation = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1]
    ];

    // 対戦状態
    this.currentPlayer = 1;
    this.gameOver = false;
    this.result = null;

    // 現在の手番で実行した操作
    this.turnActions = {
      rotation: false,
      drop: false
    };
  }

  // =========================
  // 盤面管理
  // =========================

  createBoard() {
    return Array.from(
      { length: SIZE },
      () => Array.from(
        { length: SIZE },
        () => Array(SIZE).fill(null)
      )
    );
  }

  getCell(position) {
    const { x, y, z } = position;
    return this.board[z][y][x];
  }

  setCell(position, value) {
    const { x, y, z } = position;
    this.board[z][y][x] = value;
  }

  // =========================
  // 回転処理
  // =========================

  multiplyMatrix(A, B) {
    return A.map((row, i) =>
      row.map((_, j) =>
        A[i][0] * B[0][j] +
        A[i][1] * B[1][j] +
        A[i][2] * B[2][j]
      )
    );
  }

  getRotationMatrix(axis, degrees) {
    const c = Math.round(
      Math.cos(degrees * Math.PI / 180)
    );

    const s = Math.round(
      Math.sin(degrees * Math.PI / 180)
    );

    if (axis === "x") {
      return [
        [1, 0, 0],
        [0, c, -s],
        [0, s, c]
      ];
    }

    if (axis === "y") {
      return [
        [c, 0, s],
        [0, 1, 0],
        [-s, 0, c]
      ];
    }

    throw new Error("Invalid rotation axis");
  }

  transposeMatrix(matrix) {
    return matrix[0].map((_, i) =>
      matrix.map(row => row[i])
    );
  }

  multiplyVector(matrix, vector) {
    return {
      x: matrix[0][0] * vector.x +
         matrix[0][1] * vector.y +
         matrix[0][2] * vector.z,

      y: matrix[1][0] * vector.x +
         matrix[1][1] * vector.y +
         matrix[1][2] * vector.z,

      z: matrix[2][0] * vector.x +
         matrix[2][1] * vector.y +
         matrix[2][2] * vector.z
    };
  }

  // 立方体を回転させる内部処理
  // 立方体を回転させる内部処理
rotate(direction) {
  const rotations = {
    forward:  { axis: "x", angle:  90 },
    backward: { axis: "x", angle: -90 },
    left:     { axis: "y", angle: -90 },
    right:    { axis: "y", angle:  90 }
  };

  const rotation = rotations[direction];

  if (!rotation) {
    throw new Error("Invalid rotation direction");
  }

  // 立方体自身のローカル座標を基準に回転
  const Q = this.getRotationMatrix(
    rotation.axis,
    rotation.angle
  );

  this.orientation = this.multiplyMatrix(
    Q,
    this.orientation
  );

  // 世界の重力方向は常に下（論理Z=-1）
  const worldGravity = {
    x: 0,
    y: 0,
    z: -1
  };

  // 世界重力を立方体のローカル座標に変換
  const inverseOrientation =
    this.transposeMatrix(this.orientation);

  this.gravity = this.multiplyVector(
    inverseOrientation,
    worldGravity
  );

  console.log(
    "重力の世界座標:",
    this.multiplyVector(this.orientation, this.gravity)
  );

  // 新しい重力方向に球を整列
  this.settle();
}

  // =========================
  // 重力・落下処理
  // =========================

  // 重力方向に沿った1本の列を取得
  getLinePositions(a, b) {
    const { x, y, z } = this.gravity;

    if (x !== 0) {
      const xs = x < 0
        ? Array.from(
            { length: SIZE },
            (_, i) => SIZE - 1 - i
          )
        : Array.from(
            { length: SIZE },
            (_, i) => i
          );

      return xs.map(px => ({
        x: px,
        y: a,
        z: b
      }));
    }

    if (y !== 0) {
      const ys = y < 0
        ? Array.from(
            { length: SIZE },
            (_, i) => SIZE - 1 - i
          )
        : Array.from(
            { length: SIZE },
            (_, i) => i
          );

      return ys.map(py => ({
        x: a,
        y: py,
        z: b
      }));
    }

    const zs = z < 0
      ? Array.from(
          { length: SIZE },
          (_, i) => SIZE - 1 - i
        )
      : Array.from(
          { length: SIZE },
          (_, i) => i
        );

    return zs.map(pz => ({
      x: a,
      y: b,
      z: pz
    }));
  }

  // すべての列について球を重力方向に詰める
  settle() {
    for (let a = 0; a < SIZE; a++) {
      for (let b = 0; b < SIZE; b++) {
        const positions = this.getLinePositions(a, b);

        const balls = positions
          .map(position => this.getCell(position))
          .filter(value => value !== null);

        positions.forEach(position => {
          this.setCell(position, null);
        });

        const start = SIZE - balls.length;

        balls.forEach((ball, index) => {
          this.setCell(
            positions[start + index],
            ball
          );
        });
      }
    }
  }

  // 球を投入する内部処理
  dropBall(player, a, b) {
    if (player !== 1 && player !== 2) {
      throw new Error("Player must be 1 or 2");
    }

    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 0 || a >= SIZE ||
      b < 0 || b >= SIZE
    ) {
      return false;
    }

    const positions = this.getLinePositions(a, b);

    if (this.getCell(positions[0]) !== null) {
      return false;
    }

    this.setCell(positions[0], player);

    this.settle();

    return true;
  }

  // =========================
  // 勝利ライン判定
  // =========================

  getWinningDirections() {
    const directions = [];

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) {
            continue;
          }

          // 逆方向の重複を除外
          if (
            x < 0 ||
            (x === 0 && y < 0) ||
            (x === 0 && y === 0 && z < 0)
          ) {
            continue;
          }

          directions.push({ x, y, z });
        }
      }
    }

    return directions;
  }

  checkWinningLines() {
    const directions = this.getWinningDirections();

    const winningLines = {
      1: [],
      2: []
    };

    for (let z = 0; z < SIZE; z++) {
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const player = this.board[z][y][x];

          if (player === null) {
            continue;
          }

          for (const direction of directions) {
            // 直前に同色の球があれば重複判定しない
            const prevX = x - direction.x;
            const prevY = y - direction.y;
            const prevZ = z - direction.z;

            if (
              prevX >= 0 && prevX < SIZE &&
              prevY >= 0 && prevY < SIZE &&
              prevZ >= 0 && prevZ < SIZE &&
              this.board[prevZ][prevY][prevX] === player
            ) {
              continue;
            }

            const endX = x + direction.x * 4;
            const endY = y + direction.y * 4;
            const endZ = z + direction.z * 4;

            if (
              endX < 0 || endX >= SIZE ||
              endY < 0 || endY >= SIZE ||
              endZ < 0 || endZ >= SIZE
            ) {
              continue;
            }

            let isWinning = true;

            for (let i = 1; i < 5; i++) {
              const nextX = x + direction.x * i;
              const nextY = y + direction.y * i;
              const nextZ = z + direction.z * i;

              if (
                this.board[nextZ][nextY][nextX] !== player
              ) {
                isWinning = false;
                break;
              }
            }

            if (isWinning) {
              winningLines[player].push({
                start: { x, y, z },
                direction
              });
            }
          }
        }
      }
    }

    return winningLines;
  }

  checkWinner() {
    const winningLines = this.checkWinningLines();

    const player1Count = winningLines[1].length;
    const player2Count = winningLines[2].length;

    if (player1Count === 0 && player2Count === 0) {
      return {
        winner: null,
        draw: false,
        lines: winningLines
      };
    }

    if (player1Count > player2Count) {
      return {
        winner: 1,
        draw: false,
        reason: "winning-lines",
        lines: winningLines
      };
    }

    if (player2Count > player1Count) {
      return {
        winner: 2,
        draw: false,
        reason: "winning-lines",
        lines: winningLines
      };
    }

    return {
      winner: null,
      draw: true,
      reason: "line-count-tie",
      lines: winningLines
    };
  }

  // =========================
  // ゲーム進行管理
  // =========================

  // 回転操作
  playRotation(direction) {
    if (this.gameOver) {
      return {
        success: false,
        message: "Game is over"
      };
    }

    if (this.turnActions.rotation) {
      return {
        success: false,
        message: "Rotation already used this turn"
      };
    }

    this.rotate(direction);

    this.turnActions.rotation = true;

    return this.completeTurnIfReady();
  }

  // 投入操作
  playDrop(a, b) {
    if (this.gameOver) {
      return {
        success: false,
        message: "Game is over"
      };
    }

    if (this.turnActions.drop) {
      return {
        success: false,
        message: "Drop already used this turn"
      };
    }

    const success = this.dropBall(
      this.currentPlayer,
      a,
      b
    );

    if (!success) {
      return {
        success: false,
        message: "Invalid drop position"
      };
    }

    this.turnActions.drop = true;

    return this.completeTurnIfReady();
  }

  // 回転と投入が両方完了したら手番を終了
  completeTurnIfReady() {
    const ready =
      this.turnActions.rotation &&
      this.turnActions.drop;

    if (!ready) {
      return {
        success: true,
        turnCompleted: false,
        currentPlayer: this.currentPlayer
      };
    }

    // 勝敗判定
    const result = this.checkWinner();

    if (result.winner !== null || result.draw) {
      this.gameOver = true;

      this.result = {
        ...result,
        reason: result.reason || "winning-lines"
      };

      return {
        success: true,
        turnCompleted: true,
        gameOver: true,
        result: this.result
      };
    }

    // 盤面が満杯なら引き分け
    if (this.isBoardFull()) {
      this.gameOver = true;

      this.result = {
        winner: null,
        draw: true,
        reason: "board-full",
        lines: result.lines
      };

      return {
        success: true,
        turnCompleted: true,
        gameOver: true,
        result: this.result
      };
    }

    // 次のプレイヤーへ交代
    this.currentPlayer =
      this.currentPlayer === 1 ? 2 : 1;

    // 次の手番の操作状態を初期化
    this.turnActions = {
      rotation: false,
      drop: false
    };

    return {
      success: true,
      turnCompleted: true,
      gameOver: false,
      currentPlayer: this.currentPlayer
    };
  }

  // 盤面が満杯か確認
  isBoardFull() {
    for (let z = 0; z < SIZE; z++) {
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if (this.board[z][y][x] === null) {
            return false;
          }
        }
      }
    }

    return true;
  }

  // 現在のゲーム状態を取得
  getGameState() {
    return {
      currentPlayer: this.currentPlayer,
      gravity: { ...this.gravity },
      rotationDone: this.turnActions.rotation,
      dropDone: this.turnActions.drop,
      gameOver: this.gameOver,
      result: this.result
    };
  }

  // =========================
  // デバッグ表示
  // =========================

  printBoard() {
    for (let z = SIZE - 1; z >= 0; z--) {
      console.log(`Z = ${z}`);

      for (let y = 0; y < SIZE; y++) {
        console.log(this.board[z][y].join(" "));
      }

      console.log("");
    }
  }
}