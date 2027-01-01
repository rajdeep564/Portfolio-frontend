import {
  Camera,
  Geometry,
  Mesh,
  Plane,
  Program,
  Renderer,
  RenderTarget,
  Transform,
  Triangle,
  Vec3,
} from "ogl";
import {
  buildDrone,
  buildMap,
  buildRotor,
  buildTram,
  pointOnRoute,
  ROTOR_POSITIONS,
  ROUTE_LENGTH,
  STOP_DISTANCES,
  STOP_HEIGHTS,
  STOP_POSITIONS,
} from "@/components/system-map/models";
import { buildProps, ramp } from "@/components/system-map/props";
import type { MeshData } from "@/components/system-map/shapes";

type Rgb = [number, number, number];
export type ScreenPoint = { x: number; y: number; height: number; overText: boolean };

const rgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

// Palette order: base, mid, accent, ink, wire, clay, sun, sky, card.
const PALETTE = [
  "#fbfaf6",
  "#e2ddd2",
  "#3f9a3a",
  "#2b3a5a",
  "#c4bdb0",
  "#dc7353",
  "#efb64f",
  "#6aa9dc",
  "#e3c59b",
].map(rgb);
const SHADE: Rgb = [0.74, 0.75, 0.8];

// The map keeps its own colours in both modes. Only the page behind it changes.
const THEMES = {
  light: { background: rgb("#fbfdfa"), shadow: [0.17, 0.19, 0.27, 0.2] },
  dark: { background: rgb("#121311"), shadow: [0, 0, 0, 0.55] },
};

const CENTER: [number, number] = [-0.65, 0];
// Page measurements in pixels. The map keeps clear of all of these.
const WIDE = 1024;
const HEADER = 56;
const LABEL = 40;
const EDGE = 20;
// The camera looks down from the same corner all the time, so these never change.
const CAMERA_OFFSET = [16, 13, 16];
const SCREEN_RIGHT = [Math.SQRT1_2, 0, -Math.SQRT1_2];
const SCREEN_UP = (() => {
  const [x, y] = CAMERA_OFFSET;
  const ground = Math.hypot(x, x);
  const length = Math.hypot(ground, y);
  return [(-y / length) * Math.SQRT1_2, ground / length, (-y / length) * Math.SQRT1_2];
})();
const TRAMS = 3;
// Joins in when a visitor follows a request, and travels with the camera.
const GUIDE = TRAMS;
const GUIDE_RUN_UP = 2.6;
const TRAM_SPEED = 2.1;
const WAIT_SECONDS = 1.1;
// A small show formation above the pad.
const DRONES = [
  { x: 0.2, y: 1.2, z: -0.2, turn: 0.35 },
  { x: 1, y: 1.65, z: -0.65, turn: 0.35 },
  { x: 1.05, y: 0.8, z: 0.15, turn: 0.35 },
];
const ROTOR_SPEED = 17;
const GROUND_HALF = 9;
const SHADOW_SIZE = 1024;
const DIMMED = 0.62;
const DIM_SPEED = 4.5;
const HOVER_SPEED = 10;
// Buildings rise one after another when the map first appears.
const RISE_SECONDS = 0.75;
const RISE_GAP = 0.12;
// The camera steps back a little on the way to the next stop.
const PULL_BACK = 0.3;

const vertex = /* glsl */ `
  attribute vec3 position;
  attribute vec3 normal;
  attribute float color;
  attribute float stop;
  attribute float wire;
  uniform mat4 modelMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  uniform vec3 uPalette[9];
  uniform float uDim[7];
  uniform vec2 uCenter[7];
  uniform vec2 uSize[7];
  uniform float uPlaced;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vWire;
  varying float vDim;
  void main() {
    vec3 local = position;
    vDim = 0.0;
    if (stop > -0.5) {
      int i = int(stop + 0.5);
      vDim = uDim[i];
      if (uPlaced > 0.5) {
        local.xz = uCenter[i] + (local.xz - uCenter[i]) * uSize[i].x;
        local.y *= uSize[i].y;
      }
    }
    vec4 world = modelMatrix * vec4(local, 1.0);
    vColor = uPalette[int(color + 0.5)];
    vNormal = mat3(modelMatrix) * normal;
    vHeight = world.y;
    vWire = wire;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// One soft light from the upper left, plus a cool tint on the sides facing away.
const fragment = /* glsl */ `
  precision highp float;
  uniform vec3 uPalette[9];
  uniform vec3 uBackground;
  uniform vec3 uShade;
  uniform float uTrams[4];
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vWire;
  varying float vDim;
  const vec3 LIGHT = vec3(-0.448, 0.815, 0.367);
  const vec3 VIEW = vec3(0.613, 0.498, 0.613);
  void main() {
    vec3 normal = normalize(vNormal);
    vec3 base = vColor;
    float glow = 0.0;
    if (vWire >= 0.0) {
      for (int i = 0; i < 4; i++) {
        float behind = uTrams[i] - vWire;
        glow = max(glow, smoothstep(0.0, 0.3, behind) * (1.0 - smoothstep(0.3, 2.6, behind)));
      }
      base = mix(base, uPalette[2], glow);
    }
    float lit = smoothstep(-0.35, 0.8, dot(normal, LIGHT));
    float contact = mix(0.84, 1.0, smoothstep(0.0, 0.4, vHeight));
    float shine = pow(max(dot(normal, normalize(LIGHT + VIEW)), 0.0), 48.0) * 0.22;
    vec3 color = base * mix(uShade, vec3(1.0), max(lit, glow * 0.8)) * mix(contact, 1.0, glow) + shine;
    gl_FragColor = vec4(mix(color, uBackground, vDim), 1.0);
  }
`;

// Draws the map flattened along the light, seen from above.
const castVertex = /* glsl */ `
  attribute vec3 position;
  void main() {
    vec2 ground = position.xz + position.y * vec2(0.55, -0.45);
    gl_Position = vec4(ground / ${GROUND_HALF.toFixed(1)}, 0.0, 1.0);
  }
`;
const castFragment = /* glsl */ `
  precision highp float;
  void main() {
    gl_FragColor = vec4(1.0);
  }
`;

const blurVertex = /* glsl */ `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;
const blurFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;
  uniform vec2 uDirection;
  varying vec2 vUv;
  void main() {
    float sum = 0.0;
    float total = 0.0;
    for (int i = -8; i <= 8; i++) {
      float weight = exp(-float(i * i) / 24.0);
      sum += texture2D(tMap, vUv + uDirection * float(i)).r * weight;
      total += weight;
    }
    gl_FragColor = vec4(vec3(sum / total), 1.0);
  }
`;

const groundVertex = /* glsl */ `
  attribute vec3 position;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  varying vec2 vUv;
  void main() {
    vec2 ground = position.xy * ${(GROUND_HALF * 2).toFixed(1)};
    vUv = position.xy + 0.5;
    gl_Position = projectionMatrix * viewMatrix * vec4(ground.x, -0.01, ground.y, 1.0);
  }
`;
const groundFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tMap;
  uniform vec4 uShadow;
  uniform float uReveal;
  varying vec2 vUv;
  void main() {
    float alpha = texture2D(tMap, vUv).r * uShadow.a * uReveal;
    gl_FragColor = vec4(uShadow.rgb * alpha, alpha);
  }
`;

const blobVertex = /* glsl */ `
  attribute vec3 position;
  uniform mat4 modelMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  varying vec2 vPoint;
  void main() {
    vPoint = position.xy * 2.0;
    vec4 world = modelMatrix * vec4(position.x * 0.95, 0.04, position.y * 1.45, 1.0);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const blobFragment = /* glsl */ `
  precision highp float;
  uniform vec4 uShadow;
  varying vec2 vPoint;
  void main() {
    float alpha = (1.0 - smoothstep(0.35, 1.0, length(vPoint))) * min(uShadow.a * 1.5, 0.42);
    gl_FragColor = vec4(uShadow.rgb * alpha, alpha);
  }
`;

/** Where the hero text column ends. It matches the layout in hero-section.tsx. */
function textRight(width: number) {
  const container = Math.min(width, 1280);
  return (width - container) / 2 + 40 + (container - 80) * 0.38;
}

/** The space the whole map takes up on screen, in map units around its centre. */
const EXTENT = (() => {
  const points: number[][] = [
    [-5.4, 0, 4.45],
    [-5.4, 0.9, 3.55],
    [4.3, 0, 4.3],
  ];
  STOP_POSITIONS.forEach(([x, z], i) => {
    const reach = i === 3 ? 1.05 : 0.8;
    points.push([x - 0.6, STOP_HEIGHTS[i], z - 0.6], [x + reach, 0, z + reach]);
    points.push([x - reach, 0, z + reach], [x + reach, 0, z - reach]);
  });
  const [padX, padZ] = STOP_POSITIONS[3];
  DRONES.forEach(({ x, y, z }) => points.push([padX + x + 0.5, y + 0.1, padZ + z - 0.5]));
  const along = (axis: number[]) =>
    points.map(([x, y, z]) => (x - CENTER[0]) * axis[0] + y * axis[1] + (z - CENTER[1]) * axis[2]);
  const [across, up] = [along(SCREEN_RIGHT), along(SCREEN_UP)];
  return {
    left: Math.min(...across),
    right: Math.max(...across),
    bottom: Math.min(...up),
    top: Math.max(...up),
  };
})();

/** Rises past full size, then settles. */
const easeOutBack = (t: number) => 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Trams ease out of one stop and into the next, then wait a moment.
const LEGS = [0, ...STOP_DISTANCES, ROUTE_LENGTH].slice(1).map((to, i) => {
  const from = i ? STOP_DISTANCES[i - 1] : 0;
  return { from, to, seconds: (to - from) / TRAM_SPEED + 0.6 };
});
const TRIP_SECONDS = LEGS.reduce((total, { seconds }) => total + seconds + WAIT_SECONDS, 0);

function tramAt(time: number) {
  let left = time % TRIP_SECONDS;
  for (let i = 0; i < LEGS.length; i += 1) {
    const { from, to, seconds } = LEGS[i];
    if (left < seconds) {
      const t = left / seconds;
      return { distance: from + (to - from) * t * t * (3 - 2 * t), stop: -1, waited: 0 };
    }
    left -= seconds;
    if (left < WAIT_SECONDS) return { distance: to, stop: i, waited: left / WAIT_SECONDS };
    left -= WAIT_SECONDS;
  }
  return { distance: ROUTE_LENGTH, stop: -1, waited: 0 };
}

/** How far the nearest building stands from the rail, so the camera can frame both. */
function stationOffset(distance: number): [number, number] {
  const offset = (i: number) => {
    const [railX, railZ] = pointOnRoute(STOP_DISTANCES[i]);
    return [(STOP_POSITIONS[i][0] - railX) * 0.7, (STOP_POSITIONS[i][1] - railZ) * 0.7];
  };
  const next = STOP_DISTANCES.findIndex((stop) => stop >= distance);
  if (next === 0) return offset(0) as [number, number];
  if (next === -1) return offset(STOP_DISTANCES.length - 1) as [number, number];
  const t = (distance - STOP_DISTANCES[next - 1]) / (STOP_DISTANCES[next] - STOP_DISTANCES[next - 1]);
  const [before, after] = [offset(next - 1), offset(next)];
  return [before[0] + (after[0] - before[0]) * t, before[1] + (after[1] - before[1]) * t];
}

function geometryFrom(gl: Renderer["gl"], { position, normal, color, stop, wire, index }: MeshData) {
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(position) },
    normal: { size: 3, data: new Float32Array(normal) },
    color: { size: 1, data: new Float32Array(color) },
    stop: { size: 1, data: new Float32Array(stop) },
    wire: { size: 1, data: new Float32Array(wire) },
    index: { data: new Uint32Array(index) },
  });
}

/** Renders a soft shadow of everything that stands still. It is drawn once and reused. */
function bakeShadow(renderer: Renderer, geometry: Geometry) {
  const { gl } = renderer;
  const size = { width: SHADOW_SIZE, height: SHADOW_SIZE, depth: false };
  const [first, second] = [new RenderTarget(gl, size), new RenderTarget(gl, size)];
  const cast = new Program(gl, {
    vertex: castVertex,
    fragment: castFragment,
    cullFace: false,
    depthTest: false,
  });
  renderer.render({ scene: new Mesh(gl, { geometry, program: cast, frustumCulled: false }), target: first });

  const uniforms = { tMap: { value: first.texture }, uDirection: { value: [0, 0] } };
  const blur = new Program(gl, { vertex: blurVertex, fragment: blurFragment, uniforms, depthTest: false });
  const screen = new Mesh(gl, { geometry: new Triangle(gl), program: blur });
  [1.5, 1].forEach((spread) => {
    uniforms.tMap.value = first.texture;
    uniforms.uDirection.value = [spread / SHADOW_SIZE, 0];
    renderer.render({ scene: screen, target: second });
    uniforms.tMap.value = second.texture;
    uniforms.uDirection.value = [0, spread / SHADOW_SIZE];
    renderer.render({ scene: screen, target: first });
  });
  return first.texture;
}

export function createScene(
  canvas: HTMLCanvasElement,
  { dark, still, onMove }: { dark: boolean; still: boolean; onMove: (points: ScreenPoint[]) => void },
) {
  const container = canvas.parentElement!;
  const renderer = new Renderer({
    canvas,
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    dpr: Math.min(window.devicePixelRatio, 2),
  });
  const { gl } = renderer;
  gl.clearColor(0, 0, 0, 0);

  const theme = THEMES[dark ? "dark" : "light"];
  const uniforms = {
    uPalette: { value: PALETTE },
    uBackground: { value: theme.background },
    uShade: { value: SHADE },
    uDim: { value: STOP_POSITIONS.map(() => 0) },
    uCenter: { value: STOP_POSITIONS },
    uSize: { value: STOP_POSITIONS.map(() => [1, 1]) },
    uTrams: { value: Array.from({ length: TRAMS + 1 }, () => 0) },
  };
  // Everything shares one look. Only the map itself is scaled inside the shader.
  const material = (placed: number) =>
    new Program(gl, {
      vertex,
      fragment,
      uniforms: { ...uniforms, uPlaced: { value: placed } },
      cullFace: false,
    });
  const solid = material(0);

  const scene = new Transform();
  const addMesh = (geometry: Geometry) => {
    const mesh = new Mesh(gl, { geometry, program: solid, frustumCulled: false });
    mesh.setParent(scene);
    return mesh;
  };

  const mapGeometry = geometryFrom(gl, buildMap());
  addMesh(mapGeometry).program = material(1);

  const buildings = STOP_POSITIONS.map(([x, z]) => {
    const building = new Transform();
    building.setParent(scene);
    building.position.set(x, 0, z);
    return building;
  });
  const geometries = new Map<MeshData, Geometry>();
  const props = buildProps().map(({ stop, mesh, at, move }) => {
    const geometry = geometries.get(mesh) ?? geometryFrom(gl, mesh);
    geometries.set(mesh, geometry);
    const part = addMesh(geometry);
    part.setParent(buildings[stop]);
    part.position.set(...at);
    return { part, move };
  });

  const shadowUniforms = {
    tMap: { value: bakeShadow(renderer, mapGeometry) },
    uShadow: { value: theme.shadow },
    uReveal: { value: 1 },
  };
  const ground = new Program(gl, {
    vertex: groundVertex,
    fragment: groundFragment,
    uniforms: shadowUniforms,
    cullFace: false,
    transparent: true,
    depthWrite: false,
  });
  ground.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  new Mesh(gl, { geometry: new Plane(gl), program: ground, frustumCulled: false }).setParent(scene);

  const tramGeometry = geometryFrom(gl, buildTram());
  const blob = new Program(gl, {
    vertex: blobVertex,
    fragment: blobFragment,
    uniforms: { uShadow: shadowUniforms.uShadow },
    cullFace: false,
    transparent: true,
    depthWrite: false,
  });
  blob.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const trams = Array.from({ length: TRAMS + 1 }, () => {
    const tram = addMesh(tramGeometry);
    new Mesh(gl, { geometry: new Plane(gl), program: blob, frustumCulled: false }).setParent(tram);
    return tram;
  });
  const droneGeometry = geometryFrom(gl, buildDrone());
  const rotorGeometry = geometryFrom(gl, buildRotor());
  const [padX, padZ] = STOP_POSITIONS[3];
  const drones = DRONES.map(({ x, y, z, turn }) => {
    const body = addMesh(droneGeometry);
    body.rotation.order = "YXZ";
    body.rotation.y = turn;
    const rotors = ROTOR_POSITIONS.map((position) => {
      const rotor = addMesh(rotorGeometry);
      rotor.setParent(body);
      rotor.position.set(...position);
      return rotor;
    });
    const shade = new Mesh(gl, { geometry: new Plane(gl), program: blob, frustumCulled: false });
    shade.setParent(scene);
    shade.position.set(padX + x, Math.hypot(x, z) < 0.9 ? 0.24 : 0, padZ + z);
    shade.scale.set(0.75);
    return { x, y, z, body, rotors, shade };
  });

  const camera = new Camera(gl, { near: 0.1, far: 80 });
  const projected = new Vec3();
  let width = 0;
  let height = 0;
  let clock = 0;
  let lastTime = 0;
  let frameId = 0;
  let visible = true;
  let focus = 0;
  let focusFrom = 0;
  let focusTo = 0;
  let along = STOP_DISTANCES[0];
  let alongFrom = along;
  let alongTo = along;
  let progress = 1;
  let duration = 1;
  let cameraMoved = true;
  let activeStop: number | null = null;
  let hoveredStop: number | null = null;
  // Seconds since the map appeared. A still map skips the entrance.
  let age = still ? 60 : 0;
  let pullBack = 0;
  const hover = STOP_POSITIONS.map(() => 0);
  const bounce = STOP_POSITIONS.map(() => 0);

  function placeCamera() {
    const wide = width >= WIDE;
    const mix = (from: number, to: number, t: number) => from + (to - from) * t;

    // Overview: the largest size at which every building and name fits in the free space.
    const free = {
      left: wide ? textRight(width) + EDGE : EDGE / 2,
      right: width - EDGE,
      top: (wide ? HEADER : 0) + LABEL,
      bottom: height - EDGE,
    };
    const overview = Math.max(
      (EXTENT.right - EXTENT.left) / (free.right - free.left),
      (EXTENT.top - EXTENT.bottom) / (free.bottom - free.top),
    );
    const overviewX = (EXTENT.left + EXTENT.right) / 2 - ((free.left + free.right - width) / 2) * overview;
    const overviewY = (EXTENT.top + EXTENT.bottom) / 2 + ((free.top + free.bottom - height) / 2) * overview;

    // Close up: one building, centred in the same free space.
    const close = Math.max((wide ? 5.6 : 6.4) / (free.right - free.left), 5.3 / (free.bottom - free.top));
    const closeX = -((free.left + free.right - width) / 2) * close;
    const closeY = ((free.top + free.bottom - height) / 2) * close + 0.35;

    const away = Math.sin(progress * Math.PI) ** 2 * pullBack;
    const scale = mix(overview, close, focus - away);
    const middleX = mix(overviewX, closeX, focus);
    const middleY = mix(overviewY, closeY, focus);
    const [railX, railZ] = pointOnRoute(along);
    const [offsetX, offsetZ] = stationOffset(along);
    const x = CENTER[0] + (railX + offsetX - CENTER[0]) * focus;
    const z = CENTER[1] + (railZ + offsetZ - CENTER[1]) * focus;
    const y = 0.5 * focus;
    camera.orthographic({
      left: middleX - (width / 2) * scale,
      right: middleX + (width / 2) * scale,
      top: middleY + (height / 2) * scale,
      bottom: middleY - (height / 2) * scale,
      near: 0.1,
      far: 80,
    });
    camera.position.set(x + CAMERA_OFFSET[0], y + CAMERA_OFFSET[1], z + CAMERA_OFFSET[2]);
    camera.lookAt([x, y, z]);
    camera.updateMatrixWorld();
  }

  function reportPositions() {
    const toScreen = (x: number, y: number, z: number) => {
      projected.set(x, y, z);
      camera.project(projected);
      return [((projected.x + 1) / 2) * width, ((1 - projected.y) / 2) * height];
    };
    onMove(
      STOP_POSITIONS.map(([x, z], i) => {
        // The far corner of the roof is the highest point on screen.
        const [screenX, top] = toScreen(x - 0.6, STOP_HEIGHTS[i], z - 0.6);
        const [, bottom] = toScreen(x, 0, z);
        const overText = width >= WIDE && screenX - LABEL < textRight(width);
        return { x: screenX, y: top, height: bottom - top, overText };
      }),
    );
  }

  function draw() {
    bounce.fill(0);
    const trafficScale = ramp(age, 1, 1.5);
    trams.forEach((tram, i) => {
      const guide = i === GUIDE;
      const scheduled = tramAt(clock + (i * TRIP_SECONDS) / TRAMS);
      const distance = guide ? along : scheduled.distance;
      const scale = guide ? Math.min(focus * 2.5, 1) : (1 - Math.min(focus * 2.5, 1)) * trafficScale;
      tram.visible = scale > 0.01;
      tram.scale.set(Math.max(scale, 0.01));
      uniforms.uTrams.value[i] = tram.visible ? distance : -10;
      const [x, z] = pointOnRoute(distance);
      const [backX, backZ] = pointOnRoute(distance - 0.25);
      const [frontX, frontZ] = pointOnRoute(distance + 0.25);
      tram.position.set(x, 0.03, z);
      tram.rotation.y = Math.atan2(frontX - backX, frontZ - backZ);
      // The building gives a small, happy bounce when its tram arrives.
      const { stop, waited } = scheduled;
      if (!guide && tram.visible && stop >= 0 && stop < STOP_POSITIONS.length) {
        bounce[stop] = Math.sin(waited * Math.PI * 3) * (1 - waited) ** 2 * 0.05;
      }
    });
    const sizes = STOP_POSITIONS.map((_, i) => {
      const risen = easeOutBack(Math.min(Math.max((age - 0.15 - i * RISE_GAP) / RISE_SECONDS, 0), 1));
      const width = Math.max(risen * (1 + hover[i] * 0.05), 0.001);
      return [width, Math.max(risen * (1 + bounce[i] + hover[i] * 0.07), 0.001)];
    });
    uniforms.uSize.value = sizes;
    shadowUniforms.uReveal.value = ramp(age, 0.4, 1.5);
    buildings.forEach((building, i) => building.scale.set(sizes[i][0], sizes[i][1], sizes[i][0]));
    props.forEach(({ part, move }) => move(part, clock));
    const [padSize] = sizes[3];
    drones.forEach(({ x, y, z, body, rotors, shade }, i) => {
      // They drift together, each a beat behind the last, leaning into the movement.
      const beat = clock * 0.9 - i * 0.7;
      // They take off from the pad once it has risen.
      const flight = ramp(age, 0.9 + i * 0.15, 1.9 + i * 0.15);
      const height = 0.45 + (y - 0.45) * flight + Math.sin(beat * 1.7) * 0.07;
      body.position.set(padX + x * flight + Math.sin(beat) * 0.09, height, padZ + z * flight);
      body.scale.set(Math.min(padSize, 1) * Math.max(ramp(age, 0.7, 1.1), 0.001));
      shade.scale.set(0.75 * Math.max(flight, 0.001));
      body.rotation.z = -Math.cos(beat) * 0.1;
      body.rotation.x = 0.05;
      rotors.forEach((rotor, j) => {
        rotor.rotation.y = clock * ROTOR_SPEED * (j === 0 || j === 3 ? 1 : -1);
      });
    });
    if (cameraMoved) {
      placeCamera();
      reportPositions();
      cameraMoved = false;
    }
    renderer.render({ scene, camera });
  }

  const dimFor = (stop: number) => (activeStop === null || activeStop === stop ? 0 : DIMMED);

  function frame(now: number) {
    const seconds = Math.max(now - lastTime, 0) / 1000;
    lastTime = now;
    clock += Math.min(seconds, 0.05);
    age += Math.min(seconds, 0.05);
    const hoverBlend = 1 - Math.exp(-seconds * HOVER_SPEED);
    hover.forEach((value, i) => {
      hover[i] = value + ((hoveredStop === i && activeStop === null ? 1 : 0) - value) * hoverBlend;
    });
    const blend = 1 - Math.exp(-seconds * DIM_SPEED);
    uniforms.uDim.value = uniforms.uDim.value.map((dim, i) => dim + (dimFor(i) - dim) * blend);
    if (progress < 1) {
      progress = Math.min(progress + seconds / duration, 1);
      const eased = easeInOut(progress);
      focus = focusFrom + (focusTo - focusFrom) * eased;
      along = alongFrom + (alongTo - alongFrom) * eased;
      cameraMoved = true;
    }
    draw();
    frameId = window.requestAnimationFrame(frame);
  }

  function updateLoop() {
    const shouldRun = visible && !document.hidden && !still;
    if (shouldRun && !frameId) {
      lastTime = performance.now();
      frameId = window.requestAnimationFrame(frame);
    } else if (!shouldRun && frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  }

  function resize() {
    width = container.clientWidth;
    height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    cameraMoved = true;
    draw();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateLoop();
  });
  visibilityObserver.observe(container);
  document.addEventListener("visibilitychange", updateLoop);

  clock = 2;
  resize();
  updateLoop();

  return {
    focusStop(stop: number | null) {
      activeStop = stop;
      pullBack = stop !== null && focus > 0.5 ? PULL_BACK : 0;
      focusFrom = focus;
      focusTo = stop === null ? 0 : 1;
      if (stop !== null) {
        // From the overview the guide tram pulls in. Between stops it leads the way.
        alongFrom = focus < 0.05 ? Math.max(STOP_DISTANCES[stop] - GUIDE_RUN_UP, 0) : along;
        alongTo = STOP_DISTANCES[stop];
      } else {
        alongFrom = along;
        alongTo = along;
      }
      duration = Math.min(Math.max(Math.abs(alongTo - alongFrom) * 0.2, 1.1), 2.2);
      progress = 0;
      if (still) {
        progress = 1;
        focus = focusTo;
        along = alongTo;
        uniforms.uDim.value = STOP_POSITIONS.map((_, i) => dimFor(i));
        cameraMoved = true;
        draw();
      }
    },
    hoverStop(stop: number | null) {
      hoveredStop = stop;
    },
    setDark(next: boolean) {
      const { background, shadow } = THEMES[next ? "dark" : "light"];
      uniforms.uBackground.value = background;
      shadowUniforms.uShadow.value = shadow;
      if (!frameId) draw();
    },
    destroy() {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", updateLoop);
    },
  };
}
