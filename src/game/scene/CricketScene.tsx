import { Environment, Lightformer, Sky } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ToneMappingMode } from "postprocessing";

import {
  FIELD_POSITIONS,
  requestShot,
  stepGame,
  type CricketGameState,
  type ShotDirection,
} from "../sim/cricket";

interface CricketSceneProps {
  gameRef: { current: CricketGameState };
  actionRef: { current: ShotDirection | null };
  onSnapshot: (state: CricketGameState) => void;
  arenaRef: { current: HTMLDivElement | null };
}

// ===== ধাপ ৬: ফিল্ডারদের জায়গা আসে গেম লজিক (FIELD_POSITIONS) থেকে =====
type FielderRefs = { current: Array<THREE.Group | null> };

function makeGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);

  context.fillStyle = "#315d42";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < 32; row += 1) {
    context.fillStyle = row % 2 === 0 ? "rgba(168,195,119,0.10)" : "rgba(5,35,28,0.08)";
    context.fillRect(0, row * 16, canvas.width, 16);
  }
  let seed = 23;
  for (let index = 0; index < 19_000; index += 1) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % canvas.width;
    seed = (seed * 16807) % 2147483647;
    const y = seed % canvas.height;
    const bright = seed % 2 === 0;
    context.fillStyle = bright ? "rgba(206,220,147,0.13)" : "rgba(8,29,25,0.16)";
    context.fillRect(x, y, 1 + (seed % 2), 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  texture.anisotropy = 4;
  return texture;
}

function makePitchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);

  context.fillStyle = "#9e7148";
  context.fillRect(0, 0, canvas.width, canvas.height);
  let seed = 7919;
  for (let index = 0; index < 4_200; index += 1) {
    seed = (seed * 48271) % 2147483647;
    const x = seed % canvas.width;
    seed = (seed * 48271) % 2147483647;
    const y = seed % canvas.height;
    context.fillStyle = seed % 3 === 0 ? "rgba(54,34,25,0.2)" : "rgba(239,197,137,0.18)";
    context.fillRect(x, y, 1 + (seed % 3), 1 + (seed % 2));
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  return texture;
}

function Ground() {
  const grass = useMemo(makeGrassTexture, []);
  const pitch = useMemo(makePitchTexture, []);

  useEffect(() => {
    return () => {
      grass.dispose();
      pitch.dispose();
    };
  }, [grass, pitch]);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.035, 0]} receiveShadow>
        <circleGeometry args={[49, 128]} />
        <meshStandardMaterial map={grass} roughness={0.96} color="#e7f2ce" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.018, 0]} receiveShadow>
        <circleGeometry args={[27.5, 128]} />
        <meshStandardMaterial map={grass} roughness={0.96} color="#d7e8ae" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, -4.1]} receiveShadow>
        <planeGeometry args={[7.4, 14.8]} />
        <meshStandardMaterial map={pitch} roughness={0.98} />
      </mesh>
      <mesh position={[0, 0.027, 1.05]} receiveShadow>
        <boxGeometry args={[6.5, 0.035, 0.075]} />
        <meshStandardMaterial color="#f6eed9" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.027, -9.05]} receiveShadow>
        <boxGeometry args={[6.5, 0.035, 0.075]} />
        <meshStandardMaterial color="#f6eed9" roughness={0.8} />
      </mesh>
      <mesh position={[-3.1, 0.028, 0.43]} receiveShadow>
        <boxGeometry args={[0.07, 0.035, 1.2]} />
        <meshStandardMaterial color="#f6eed9" roughness={0.8} />
      </mesh>
      <mesh position={[3.1, 0.028, 0.43]} receiveShadow>
        <boxGeometry args={[0.07, 0.035, 1.2]} />
        <meshStandardMaterial color="#f6eed9" roughness={0.8} />
      </mesh>
    </>
  );
}

function StadiumCrowd() {
  const count = 960;
  const heads = useRef<THREE.InstancedMesh>(null);
  const torsos = useRef<THREE.InstancedMesh>(null);
  const matrix = useMemo(() => new THREE.Object3D(), []);
  const palette = useMemo(
    () => ["#e9b65a", "#e8e1cf", "#d97048", "#7197ae", "#52765c", "#c9d0c0"],
    [],
  );

  useLayoutEffect(() => {
    if (!heads.current || !torsos.current) return;
    const headColor = new THREE.Color();
    const bodyColor = new THREE.Color();

    for (let index = 0; index < count; index += 1) {
      const row = Math.floor(index / 240);
      const seat = index % 240;
      const angle = (seat / 240) * Math.PI * 2;
      const radius = 31.7 + row * 2.85;
      const x = Math.cos(angle) * radius * 1.16;
      const z = Math.sin(angle) * radius;
      const y = 4.25 + row * 0.94;
      const colorIndex = (seat + row * 3) % palette.length;
      const color = palette[colorIndex] ?? "#e8e1cf";

      matrix.position.set(x, y + 0.55, z);
      matrix.rotation.set(0, -angle, 0);
      matrix.scale.set(0.13, 0.16, 0.13);
      matrix.updateMatrix();
      heads.current.setMatrixAt(index, matrix.matrix);
      headColor.set(color === "#e9b65a" ? "#b67d50" : "#bd8b68");
      heads.current.setColorAt(index, headColor);

      matrix.position.set(x, y + 0.24, z);
      matrix.scale.set(0.22, 0.28, 0.13);
      matrix.updateMatrix();
      torsos.current.setMatrixAt(index, matrix.matrix);
      bodyColor.set(color);
      torsos.current.setColorAt(index, bodyColor);
    }

    heads.current.instanceMatrix.needsUpdate = true;
    torsos.current.instanceMatrix.needsUpdate = true;
    if (heads.current.instanceColor) heads.current.instanceColor.needsUpdate = true;
    if (torsos.current.instanceColor) torsos.current.instanceColor.needsUpdate = true;
  }, [count, matrix, palette]);

  return (
    <group>
      <instancedMesh ref={torsos} args={[undefined, undefined, count]} castShadow={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, count]} castShadow={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial roughness={0.86} />
      </instancedMesh>
    </group>
  );
}

function Stadium() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 3.8, 0]} receiveShadow>
        <ringGeometry args={[28.5, 45, 160]} />
        <meshStandardMaterial color="#b9b4a2" roughness={0.91} side={THREE.DoubleSide} />
      </mesh>
      {[30, 34, 38, 42].map((radius, index) => (
        <mesh
          key={radius}
          rotation-x={Math.PI / 2}
          position={[0, 4.3 + index * 0.92, 0]}
          scale={[1.16, 1, 1]}
          receiveShadow
        >
          <torusGeometry args={[radius, 0.14, 6, 144]} />
          <meshStandardMaterial color={index % 2 === 0 ? "#e4d7bd" : "#647468"} roughness={0.86} />
        </mesh>
      ))}
      <mesh rotation-x={Math.PI / 2} position={[0, 8.55, 0]} scale={[1.16, 1, 1]}>
        <torusGeometry args={[44, 0.55, 8, 160]} />
        <meshStandardMaterial color="#304d43" roughness={0.68} />
      </mesh>
      <StadiumCrowd />
      <BoundaryRope />
      <StadiumLights />
      <ScoreBoard />
      <Dugout position={[-15, 0, 12.5]} />
      <Dugout position={[15, 0, 12.5]} />
    </group>
  );
}

function BoundaryRope() {
  const markers = useRef<THREE.InstancedMesh>(null);
  const matrix = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    if (!markers.current) return;
    const markerColor = new THREE.Color();
    const markerCount = 56;
    for (let index = 0; index < markerCount; index += 1) {
      const angle = (index / markerCount) * Math.PI * 2;
      const radius = 25.2;
      matrix.position.set(Math.sin(angle) * radius * 1.15, 0.25, Math.cos(angle) * radius);
      matrix.rotation.set(0, angle, 0);
      matrix.scale.set(1, 1, 1);
      matrix.updateMatrix();
      markers.current.setMatrixAt(index, matrix.matrix);
      markerColor.set(index % 4 === 0 ? "#e8b65a" : "#f3eddb");
      markers.current.setColorAt(index, markerColor);
    }
    markers.current.instanceMatrix.needsUpdate = true;
    if (markers.current.instanceColor) markers.current.instanceColor.needsUpdate = true;
  }, [matrix]);

  return (
    <group>
      <mesh rotation-x={Math.PI / 2} position={[0, 0.13, 0]} scale={[1.15, 1, 1]}>
        <torusGeometry args={[25, 0.12, 6, 160]} />
        <meshStandardMaterial color="#f2e8c9" roughness={0.72} />
      </mesh>
      <instancedMesh ref={markers} args={[undefined, undefined, 56]} castShadow receiveShadow>
        <coneGeometry args={[0.16, 0.52, 5]} />
        <meshStandardMaterial roughness={0.68} />
      </instancedMesh>
    </group>
  );
}

function StadiumLights() {
  const placements: Array<[number, number]> = [
    [-39, -25],
    [39, -25],
    [-39, 25],
    [39, 25],
  ];

  return (
    <group>
      {placements.map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 7.4, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.28, 14.8, 8]} />
            <meshStandardMaterial color="#52685d" metalness={0.52} roughness={0.42} />
          </mesh>
          <mesh position={[0, 15, 0]} castShadow>
            <boxGeometry args={[1.9, 0.8, 0.75]} />
            <meshStandardMaterial color="#e5dbc6" metalness={0.22} roughness={0.48} />
          </mesh>
          <mesh position={[0, 15, 0.42]}>
            <boxGeometry args={[1.35, 0.38, 0.08]} />
            <meshStandardMaterial color="#fff3c9" emissive="#ffe0a2" emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function ScoreBoard() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 180;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#173a31";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#edc576";
      context.font = "700 42px Arial";
      context.fillText("STADIUM  •  CRICKET 3D", 30, 78);
      context.fillStyle = "#e7ebd8";
      context.font = "500 25px Arial";
      context.fillText("SUNDAY MATCH   /   PLAY BOLD", 34, 132);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={[0, 10.1, -39.5]}>
      <mesh castShadow>
        <boxGeometry args={[11, 3.1, 0.5]} />
        <meshStandardMaterial color="#263c35" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0, 0.27]}>
        <planeGeometry args={[10.2, 2.45]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[-5.65, 0, 0]} castShadow>
        <boxGeometry args={[0.16, 3.3, 0.7]} />
        <meshStandardMaterial color="#b78c55" metalness={0.44} roughness={0.52} />
      </mesh>
      <mesh position={[5.65, 0, 0]} castShadow>
        <boxGeometry args={[0.16, 3.3, 0.7]} />
        <meshStandardMaterial color="#b78c55" metalness={0.44} roughness={0.52} />
      </mesh>
    </group>
  );
}

function Dugout({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.2, 1.3, 2.2]} />
        <meshStandardMaterial color="#d5c9ad" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <boxGeometry args={[6.8, 0.18, 2.8]} />
        <meshStandardMaterial color="#315742" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.82, 1.13]}>
        <boxGeometry args={[5.2, 0.26, 0.12]} />
        <meshStandardMaterial color="#d68a51" roughness={0.62} />
      </mesh>
    </group>
  );
}

function Wicket({ z }: { z: number }) {
  return (
    <group position={[0, 0, z]}>
      {[-0.2, 0, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.36, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.045, 0.055, 0.72, 8]} />
          <meshStandardMaterial color="#f1dba4" roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[-0.1, 0.76, 0]} castShadow>
        <boxGeometry args={[0.18, 0.055, 0.09]} />
        <meshStandardMaterial color="#e8b65a" roughness={0.54} />
      </mesh>
      <mesh position={[0.1, 0.76, 0]} castShadow>
        <boxGeometry args={[0.18, 0.055, 0.09]} />
        <meshStandardMaterial color="#e8b65a" roughness={0.54} />
      </mesh>
    </group>
  );
}

function Cricketer({
  position,
  scale = 1,
  rotation = 0,
  jersey = "#e8e2d2",
  batter = false,
  rootRef,
  batRef,
}: {
  position: [number, number, number];
  scale?: number;
  rotation?: number;
  jersey?: string;
  batter?: boolean;
  rootRef?: { current: THREE.Group | null };
  batRef?: { current: THREE.Group | null };
}) {
  return (
    <group ref={rootRef ?? null} position={position} scale={scale} rotation-y={rotation}>
      <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={jersey} flatShading roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.83, 0.015]} castShadow receiveShadow>
        <sphereGeometry args={[0.29, 12, 9]} />
        <meshStandardMaterial color="#b77e58" flatShading roughness={0.82} />
      </mesh>
      <mesh position={[0, 2.01, 0.02]} castShadow>
        <sphereGeometry args={[0.31, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={batter ? "#284d3d" : "#263b44"} flatShading roughness={0.66} />
      </mesh>
      <mesh position={[0, 1.83, -0.22]} castShadow>
        <boxGeometry args={[0.4, 0.075, 0.08]} />
        <meshStandardMaterial color="#d1a96b" metalness={0.18} roughness={0.48} />
      </mesh>
      <mesh position={[-0.2, 0.51, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.13, 0.64, 4, 8]} />
        <meshStandardMaterial color="#eee9db" flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0.2, 0.51, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.13, 0.64, 4, 8]} />
        <meshStandardMaterial color="#eee9db" flatShading roughness={0.9} />
      </mesh>
      <mesh position={[-0.2, 0.22, -0.05]} castShadow>
        <boxGeometry args={[0.31, 0.18, 0.48]} />
        <meshStandardMaterial color="#304038" roughness={0.86} />
      </mesh>
      <mesh position={[0.2, 0.22, -0.05]} castShadow>
        <boxGeometry args={[0.31, 0.18, 0.48]} />
        <meshStandardMaterial color="#304038" roughness={0.86} />
      </mesh>
      <mesh position={[-0.47, 1.33, 0]} rotation-z={-0.28} castShadow receiveShadow>
        <capsuleGeometry args={[0.095, 0.57, 4, 8]} />
        <meshStandardMaterial color={jersey} flatShading roughness={0.8} />
      </mesh>
      <mesh position={[0.43, 1.32, 0.04]} rotation-z={0.24} castShadow receiveShadow>
        <capsuleGeometry args={[0.095, 0.57, 4, 8]} />
        <meshStandardMaterial color={jersey} flatShading roughness={0.8} />
      </mesh>
      <mesh position={[-0.51, 1.01, -0.01]} castShadow>
        <sphereGeometry args={[0.13, 9, 7]} />
        <meshStandardMaterial color="#f2ead8" roughness={0.68} />
      </mesh>
      <mesh position={[0.47, 1.01, 0.07]} castShadow>
        <sphereGeometry args={[0.13, 9, 7]} />
        <meshStandardMaterial color="#f2ead8" roughness={0.68} />
      </mesh>
      {batter ? (
        <group ref={batRef ?? null} position={[0.38, 0.85, -0.04]} rotation-z={-0.12}>
          <mesh position={[0, -0.14, 0]} rotation-z={-0.13} castShadow>
            <boxGeometry args={[0.18, 0.78, 0.12]} />
            <meshStandardMaterial color="#d3a768" roughness={0.72} />
          </mesh>
          <mesh position={[0.02, 0.46, 0]} rotation-z={-0.13} castShadow>
            <cylinderGeometry args={[0.043, 0.05, 0.42, 8]} />
            <meshStandardMaterial color="#332f2b" roughness={0.62} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

function PitchPlayers({
  batterRef,
  batRef,
  fieldersRef,
}: {
  batterRef: { current: THREE.Group | null };
  batRef: { current: THREE.Group | null };
  fieldersRef: FielderRefs;
}) {
  return (
    <>
      <Wicket z={1.45} />
      <Wicket z={-9.35} />
      <Cricketer
        position={[0, 0, 0.68]}
        scale={1.05}
        jersey="#f0e9d8"
        batter
        rootRef={batterRef}
        batRef={batRef}
      />
      <Cricketer position={[0, 0, -11.2]} scale={0.86} rotation={Math.PI} jersey="#d87c4f" />
      <Cricketer position={[0, 0, 3.5]} scale={0.78} jersey="#537b8c" />
      {FIELD_POSITIONS.map((spot, index) => (
        <Cricketer
          key={spot.name}
          position={[spot.x, 0, spot.z]}
          scale={0.8}
          jersey={index % 2 === 0 ? "#d9e3ce" : "#e4d6bd"}
          rootRef={{
            get current() {
              return fieldersRef.current[index] ?? null;
            },
            set current(group: THREE.Group | null) {
              fieldersRef.current[index] = group;
            },
          }}
        />
      ))}
    </>
  );
}

function MovingBall({ ballRef }: { ballRef: { current: THREE.Group | null } }) {
  return (
    <group ref={ballRef} visible={false}>
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[0.21, 18, 14]} />
        <meshStandardMaterial color="#d85e3b" roughness={0.37} metalness={0.04} />
      </mesh>
      <mesh rotation-z={0.52} rotation-y={0.24}>
        <torusGeometry args={[0.155, 0.012, 5, 24]} />
        <meshStandardMaterial color="#f6d2ae" roughness={0.72} />
      </mesh>
      <pointLight color="#eb7148" intensity={0.42} distance={1.8} />
    </group>
  );
}

function SceneStepper({
  gameRef,
  actionRef,
  onSnapshot,
  ballRef,
  batterRef,
  batRef,
  fieldersRef,
}: CricketSceneProps & {
  ballRef: { current: THREE.Group | null };
  batterRef: { current: THREE.Group | null };
  batRef: { current: THREE.Group | null };
  fieldersRef: FielderRefs;
}) {
  const lastRevision = useRef(gameRef.current.revision);
  const cameraOffset = useMemo(() => new THREE.Vector3(), []);
  const focus = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    let next = stepGame(gameRef.current, delta);
    const action = actionRef.current;
    if (action !== null) {
      next = requestShot(next, (action === 0 ? 0 : -action) as ShotDirection);
      actionRef.current = null;
    }
    gameRef.current = next;

    const movingBall = ballRef.current;
    if (movingBall) {
      movingBall.visible = next.phase !== "intro" && next.phase !== "over";
      movingBall.position.set(next.ball.x, next.ball.y, next.ball.z);
      if (next.phase === "flight") movingBall.rotation.x += delta * 10;
      else movingBall.rotation.x += delta * 2;
    }

    // ফিল্ডাররা দৌড়ায় আর বলের দিকে মুখ ফেরায়
    const clock = performance.now() / 1000;
    next.fielders.forEach((fielder, index) => {
      const group = fieldersRef.current[index];
      if (!group) return;
      const dx = fielder.x - group.position.x;
      const dz = fielder.z - group.position.z;
      group.position.x = fielder.x;
      group.position.z = fielder.z;
      group.position.y = Math.abs(Math.sin(clock * 11 + index)) * 0.12 * Math.min(1, fielder.run);
      const facing =
        Math.hypot(dx, dz) > 0.002
          ? Math.atan2(dx, dz)
          : Math.atan2(next.ball.x - fielder.x, next.ball.z - fielder.z);
      const turn = Math.atan2(
        Math.sin(facing - group.rotation.y),
        Math.cos(facing - group.rotation.y),
      );
      group.rotation.y += turn * Math.min(1, delta * 8);
    });

    if (batRef.current) batRef.current.rotation.z = -0.12 - next.swing * 1.52;
    if (batterRef.current) {
      batterRef.current.position.x = next.phase === "flight" ? next.ball.x * 0.04 : 0;
    }

    // ===== ধাপ ১: রিয়েল ক্রিকেট গেমের মতো ক্যামেরা =====
    const cam = camera as THREE.PerspectiveCamera;
    const portrait = cam.aspect < 1;
    const ball = next.ball;
    const lookTarget: THREE.Vector3 = (cam.userData["look"] ??= new THREE.Vector3(0, 1, 0.9));
    const chasing = next.phase === "flight" || next.phase === "result";
    const wasChasing = cam.userData["chasing"] === true;
    cam.userData["chasing"] = chasing;

    let targetFov = portrait ? 44 : 30;
    let speed = 4;

    if (chasing) {
      // শটের পর: ব্যাটসম্যানের পেছনের উঁচু জায়গা থেকে বলের পিছু নেওয়া
      cameraOffset.set(
        ball.x * 0.55,
        9 + Math.min(Math.abs(ball.z), 30) * 0.18,
        Math.min(ball.z * 0.45 + 9, 12),
      );
      focus.set(ball.x, Math.max(ball.y * 0.6, 0.3), ball.z);
      targetFov = portrait ? 58 : 46;
      speed = 2.6;
    } else {
      // বল করার সময়: বোলারের পেছন থেকে (টিভি ব্রডকাস্ট ক্যামেরা)
      cameraOffset.set(0, portrait ? 9 : 8, -26);
      focus.set(0, 1.0, 0.9);
    }

    if (chasing !== wasChasing) {
      // টিভির মতো সরাসরি "কাট"
      cam.position.copy(cameraOffset);
      lookTarget.copy(focus);
    } else {
      cam.position.lerp(cameraOffset, 1 - Math.exp(-speed * delta));
      lookTarget.lerp(focus, 1 - Math.exp(-6 * delta));
    }

    if (Math.abs(cam.fov - targetFov) > 0.05) {
      cam.fov += (targetFov - cam.fov) * (1 - Math.exp(-3 * delta));
      cam.updateProjectionMatrix();
    }
    cam.lookAt(lookTarget);

    if (next.revision !== lastRevision.current) {
      lastRevision.current = next.revision;
      onSnapshot({ ...next, ball: { ...next.ball } });
    }
  });

  return null;
}

function SceneReady({ arenaRef }: { arenaRef: { current: HTMLDivElement | null } }) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      arenaRef.current?.setAttribute("data-scene-ready", "true");
    });
    return () => cancelAnimationFrame(frame);
  }, [arenaRef, camera, gl, scene]);

  return null;
}

export function CricketScene({ gameRef, actionRef, onSnapshot, arenaRef }: CricketSceneProps) {
  const ballRef = useRef<THREE.Group>(null);
  const batterRef = useRef<THREE.Group>(null);
  const batRef = useRef<THREE.Group>(null);
  const fieldersRef = useRef<Array<THREE.Group | null>>([]);

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [0, 8, -26], fov: 30, near: 0.3, far: 120 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ camera }) => camera.lookAt(0, 1, 0.9)}
    >
      <color attach="background" args={["#b9d1c7"]} />
      <fog attach="fog" args={["#b9d1c7", 70, 105]} />
      <Suspense fallback={null}>
        <Environment resolution={64}>
          <Lightformer intensity={2.2} position={[0, 14, -20]} scale={[75, 38, 1]} />
          <Lightformer
            intensity={1.1}
            color="#d5e5d8"
            position={[-34, 7, 4]}
            rotation-y={Math.PI / 2}
            scale={[44, 22, 1]}
          />
          <Lightformer
            intensity={1.25}
            color="#f5d9ae"
            position={[25, 10, 16]}
            rotation-y={-Math.PI / 2}
            scale={[35, 18, 1]}
          />
        </Environment>
      </Suspense>
      <Sky
        distance={450000}
        sunPosition={[85, 72, 42]}
        inclination={0.49}
        azimuth={0.22}
        turbidity={7.2}
        rayleigh={0.75}
        mieCoefficient={0.004}
        mieDirectionalG={0.8}
      />
      <directionalLight
        castShadow
        position={[18, 32, 15]}
        intensity={3.1}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-49}
        shadow-camera-right={49}
        shadow-camera-top={49}
        shadow-camera-bottom={-49}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-bias={-0.00015}
        shadow-normalBias={0.045}
      />
      <Ground />
      <Stadium />
      <PitchPlayers batterRef={batterRef} batRef={batRef} fieldersRef={fieldersRef} />
      <MovingBall ballRef={ballRef} />
      <SceneStepper
        gameRef={gameRef}
        actionRef={actionRef}
        onSnapshot={onSnapshot}
        arenaRef={arenaRef}
        ballRef={ballRef}
        batterRef={batterRef}
        batRef={batRef}
        fieldersRef={fieldersRef}
      />
      <SceneReady arenaRef={arenaRef} />
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={1.6} intensity={1.15} halfRes />
        <Bloom luminanceThreshold={1} intensity={0.24} mipmapBlur />
        <Vignette offset={0.32} darkness={0.24} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
