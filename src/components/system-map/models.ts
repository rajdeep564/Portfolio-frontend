import { archOutline, createBuilder, type Builder, type Point3 } from "@/components/system-map/shapes";

export const BASE = 0;
export const MID = 1;
// Green belongs to requests, and to things that are approved.
export const ACCENT = 2;
export const INK = 3;
export const WIRE = 4;
export const CLAY = 5;
export const SUN = 6;
export const SKY = 7;
export const CARD = 8;

// The rail runs along x or z between these corners, with rounded bends.
const CORNERS: [number, number][] = [
  [15, -5],
  [-4, -5],
  [-4, 0],
  [4, 0],
  [4, 4],
  [-4.9, 4],
];
const BEND_RADIUS = 1;
const SAMPLE_SPACING = 0.12;
const SLEEPER_GAP = 0.3;
const RAIL_GAP = 0.11;

// Buildings stand beside the rail, like stations.
export const STOP_POSITIONS: [number, number][] = [
  [-0.5, -6.15],
  [-5, -2.4],
  [0.1, -1.05],
  [5.35, 2.1],
  [2.4, 2.85],
  [-0.3, 3.05],
  [-2.9, 2.75],
];
export const STOP_HEIGHTS = [2.25, 1.85, 1.4, 1.7, 1.35, 1.5, 1.5];

function samplePath() {
  const points: [number, number][] = [];
  const line = (from: [number, number], to: [number, number]) => {
    const steps = Math.max(Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / SAMPLE_SPACING), 1);
    for (let i = 0; i < steps; i += 1) {
      points.push([from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
    }
  };
  let start = CORNERS[0];
  for (let i = 1; i < CORNERS.length - 1; i += 1) {
    const [previous, corner, next] = [CORNERS[i - 1], CORNERS[i], CORNERS[i + 1]];
    const towards = (point: [number, number]): [number, number] => [
      corner[0] + Math.sign(point[0] - corner[0]) * BEND_RADIUS,
      corner[1] + Math.sign(point[1] - corner[1]) * BEND_RADIUS,
    ];
    const enter: [number, number] = [
      previous[0] === corner[0] ? corner[0] : towards(previous)[0],
      previous[1] === corner[1] ? corner[1] : towards(previous)[1],
    ];
    const leave: [number, number] = [
      next[0] === corner[0] ? corner[0] : towards(next)[0],
      next[1] === corner[1] ? corner[1] : towards(next)[1],
    ];
    line(start, enter);
    const center: [number, number] = [enter[0] + leave[0] - corner[0], enter[1] + leave[1] - corner[1]];
    for (let step = 0; step < 14; step += 1) {
      const angle = (step / 14) * (Math.PI / 2);
      points.push([
        center[0] + (enter[0] - center[0]) * Math.cos(angle) + (leave[0] - center[0]) * Math.sin(angle),
        center[1] + (enter[1] - center[1]) * Math.cos(angle) + (leave[1] - center[1]) * Math.sin(angle),
      ]);
    }
    start = leave;
  }
  line(start, CORNERS[CORNERS.length - 1]);
  points.push(CORNERS[CORNERS.length - 1]);
  return points;
}

const PATH = samplePath();
const DISTANCES = PATH.reduce<number[]>((total, [x, z], i) => {
  total.push(i ? total[i - 1] + Math.hypot(x - PATH[i - 1][0], z - PATH[i - 1][1]) : 0);
  return total;
}, []);
export const ROUTE_LENGTH = DISTANCES[DISTANCES.length - 1];

export function pointOnRoute(distance: number): [number, number] {
  const wanted = Math.min(Math.max(distance, 0), ROUTE_LENGTH);
  let low = 0;
  let high = DISTANCES.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (DISTANCES[middle] <= wanted) low = middle;
    else high = middle;
  }
  const t = (wanted - DISTANCES[low]) / (DISTANCES[high] - DISTANCES[low]);
  return [
    PATH[low][0] + (PATH[high][0] - PATH[low][0]) * t,
    PATH[low][1] + (PATH[high][1] - PATH[low][1]) * t,
  ];
}

export const STOP_DISTANCES = STOP_POSITIONS.map(([stopX, stopZ]) => {
  const gaps = PATH.map(([x, z]) => Math.hypot(x - stopX, z - stopZ));
  return DISTANCES[gaps.indexOf(Math.min(...gaps))];
});

/** Gives each model its own small world, centred on its stop. */
function at(stop: number, x = 0, y = 0, z = 0): { at: Point3 } {
  const [stopX, stopZ] = STOP_POSITIONS[stop];
  return { at: [stopX + x, y, stopZ + z] };
}

/** The outline of a ring, ready to spin around the y axis. */
const ringProfile = (radius: number, y: number, thickness: number) =>
  Array.from({ length: 13 }, (_, i): [number, number] => {
    const angle = (i / 12) * Math.PI * 2;
    return [radius + Math.sin(angle) * thickness, y + Math.cos(angle) * thickness];
  });

function serverRack(b: Builder) {
  const stop = 0;
  b.box([1.5, 0.12, 1.4], 0.06, { color: MID, stop }, at(stop));
  b.box([1.3, 1.95, 1.2], 0.12, { color: BASE, stop }, at(stop, 0, 0.12));
  for (let i = 0; i < 4; i += 1) {
    const y = 0.28 + i * 0.42;
    b.box([1.06, 0.34, 0.08], 0.04, { color: INK, stop }, at(stop, 0, y, 0.6));
    b.sphere(0.045, { color: SKY, stop }, at(stop, -0.4, y + 0.17, 0.645));
    b.sphere(0.045, { color: i === 2 ? CLAY : SUN, stop }, at(stop, -0.27, y + 0.17, 0.645));
    b.box([0.5, 0.05, 0.03], 0.015, { color: MID, stop }, at(stop, 0.2, y + 0.19, 0.64));
    b.box([0.5, 0.05, 0.03], 0.015, { color: MID, stop }, at(stop, 0.2, y + 0.1, 0.64));
    [0.08, 0.17, 0.26].forEach((gap) =>
      b.box([0.02, 0.04, 0.8], 0.01, { color: MID, stop }, at(stop, 0.65, y + gap)),
    );
  }
  // Two fan wells on the roof. The blades are separate so they can spin.
  [-0.3, 0.3].forEach((x) => {
    b.cylinder(0.25, 0.03, 0.01, { color: INK, stop }, at(stop, x, 2.06));
    b.lathe(ringProfile(0.255, 2.09, 0.028), { color: MID, stop }, at(stop, x));
  });
}

function museumKiosk(b: Builder) {
  const stop = 1;
  b.cylinder(0.62, 0.15, 0.06, { color: MID, stop }, at(stop));
  b.lathe(
    [
      [0.34, 0.15],
      [0.2, 0.19],
      [0.12, 0.24],
      [0.1, 0.45],
      [0.1, 0.7],
    ],
    { color: INK, stop },
    at(stop),
  );
  const tilt = { rotateX: -0.16 };
  b.box([1.15, 1.25, 0.16], 0.08, { color: BASE, stop }, { ...at(stop, 0, 0.56), ...tilt });
  b.box([0.97, 1.03, 0.05], 0.025, { color: SUN, stop }, { ...at(stop, 0, 0.67, 0.08), ...tilt });
  // A question and its answer on the screen.
  b.box([0.46, 0.17, 0.04], 0.02, { color: BASE, stop }, { ...at(stop, 0.17, 1.37, -0.01), ...tilt });
  b.box([0.3, 0.05, 0.02], 0.01, { color: CLAY, stop }, { ...at(stop, 0.17, 1.43, 0.005), ...tilt });
  b.box([0.66, 0.36, 0.04], 0.02, { color: BASE, stop }, { ...at(stop, -0.08, 0.87, 0.07), ...tilt });
  // A rope barrier, so it reads as an exhibit.
  const posts: [number, number][] = [
    [-0.72, 0.62],
    [0.02, 0.92],
  ];
  posts.forEach(([x, z]) => {
    b.cylinder(0.12, 0.04, 0.015, { color: INK, stop }, at(stop, x, 0, z));
    b.cylinder(0.028, 0.5, 0.01, { color: SUN, stop }, at(stop, x, 0.03, z));
    b.sphere(0.055, { color: SUN, stop }, at(stop, x, 0.55, z));
  });
  const [stopX, stopZ] = STOP_POSITIONS[stop];
  const rope = Array.from({ length: 17 }, (_, i): Point3 => {
    const t = i / 16;
    const [x, z] = [0, 1].map((axis) => posts[0][axis] + (posts[1][axis] - posts[0][axis]) * t);
    return [stopX + x, 0.48 - Math.sin(t * Math.PI) * 0.16, stopZ + z];
  });
  b.tube(rope, 0.03, { color: CLAY, stop });
}

function portals(b: Builder) {
  const stop = 2;
  b.box([2.15, 0.14, 1.4], 0.07, { color: MID, stop }, at(stop, 0, 0, 0.05));
  [0.85, 1.2, 1].forEach((height, i) => {
    const x = (i - 1) * 0.66;
    b.extrude(archOutline(0.58, height), 0.62, 0.05, { color: BASE, stop }, at(stop, x, 0.14, -0.31));
    b.extrude(
      archOutline(0.34, height - 0.22),
      0.03,
      0.01,
      { color: [INK, CLAY, SKY][i], stop },
      at(stop, x, 0.14, 0.3),
    );
    b.sphere(0.028, { color: SUN, stop }, at(stop, x - 0.1, 0.42, 0.34));
    b.box([0.4, 0.04, 0.14], 0.02, { color: BASE, stop }, at(stop, x, 0.14, 0.38));
  });
}

function launchPad(b: Builder) {
  const stop = 3;
  b.cylinder(1.02, 0.12, 0.05, { color: MID, stop }, at(stop));
  b.cylinder(0.84, 0.05, 0.02, { color: BASE, stop }, at(stop, 0, 0.11));
  b.cylinder(0.5, 0.03, 0.01, { color: CLAY, stop }, at(stop, 0, 0.15));
  b.cylinder(0.4, 0.03, 0.01, { color: BASE, stop }, at(stop, 0, 0.16));
  [-0.13, 0.13].forEach((x) => b.box([0.08, 0.03, 0.42], 0.012, { color: INK, stop }, at(stop, x, 0.18)));
  b.box([0.22, 0.03, 0.08], 0.012, { color: INK, stop }, at(stop, 0, 0.18));
}

function controlledDocuments(b: Builder) {
  const stop = 4;
  const turns = [0.05, -0.07, 0.03, -0.03];
  turns.forEach((rotateY, i) => {
    const y = i * 0.17;
    b.box([1.2, 0.05, 1.5], 0.025, { color: i % 2 ? INK : SKY, stop }, { ...at(stop, 0, y), rotateY });
    b.box([1.12, 0.12, 1.42], 0.03, { color: BASE, stop }, { ...at(stop, 0.02, y + 0.045), rotateY });
  });
  b.box([1.2, 0.05, 1.5], 0.025, { color: BASE, stop }, { ...at(stop, 0, 0.68), rotateY: -0.03 });
  // The text on the page leaves room for the seal and for the stamp.
  [-0.52, -0.36, -0.2].forEach((z) =>
    b.box([0.44, 0.012, 0.05], 0.005, { color: MID, stop }, at(stop, 0.28, 0.725, z)),
  );
  [0.2, 0.36, 0.52].forEach((z) =>
    b.box([0.3, 0.012, 0.05], 0.005, { color: MID, stop }, at(stop, -0.35, 0.725, z)),
  );
}

function ledgers(b: Builder) {
  const stop = 5;
  [-0.68, 0.68].forEach((x, side) => {
    for (let i = 0; i < 3; i += 1) {
      b.cylinder(0.46, 0.27, 0.05, { color: side ? SKY : BASE, stop }, at(stop, x, i * 0.31));
      b.cylinder(0.42, 0.06, 0.01, { color: INK, stop }, at(stop, x, i * 0.31 + 0.25));
      b.sphere(0.035, { color: i ? SUN : CLAY, stop }, at(stop, x + 0.2, i * 0.31 + 0.14, 0.41));
    }
  });
  const [stopX, stopZ] = STOP_POSITIONS[stop];
  [0.14, -0.14].forEach((z) => {
    const arc = Array.from({ length: 25 }, (_, i): Point3 => {
      const angle = Math.PI - (i / 24) * Math.PI;
      return [stopX + Math.cos(angle) * 0.68, 0.9 + Math.sin(angle) * 0.5, stopZ + z];
    });
    b.tube(arc, 0.055, { color: SUN, stop });
  });
  // A small stack of coins between the books.
  [0, 0.02, -0.015, 0.01].forEach((x, i) =>
    b.cylinder(0.17, 0.07, 0.02, { color: SUN, stop }, at(stop, x, i * 0.075, 0.5)),
  );
}

function spareParts(b: Builder) {
  const stop = 6;
  const crate = (x: number, y: number, z: number, color: number) => {
    b.box([0.72, 0.56, 0.72], 0.07, { color, stop }, at(stop, x, y, z));
    b.box([0.74, 0.1, 0.16], 0.02, { color: INK, stop }, at(stop, x, y + 0.47, z));
  };
  b.box([1.75, 0.15, 1.6], 0.06, { color: MID, stop }, at(stop));
  crate(-0.4, 0.15, -0.36, CARD);
  crate(0.4, 0.15, -0.36, CARD);
  crate(-0.4, 0.72, -0.36, CARD);
  // Stock labels on the sides that face the visitor.
  b.box([0.02, 0.2, 0.28], 0.008, { color: BASE, stop }, at(stop, 0.765, 0.3, -0.42));
  b.box([0.28, 0.2, 0.02], 0.008, { color: BASE, stop }, at(stop, -0.4, 0.86, 0.005));
  b.cylinder(0.17, 0.12, 0.03, { color: INK, stop }, at(stop, -0.6, 0.15, 0.58));
  b.cylinder(0.08, 0.28, 0.02, { color: MID, stop }, at(stop, -0.6, 0.15, 0.58));
}

/** A point on the line, and the direction that points across it. */
function acrossRoute(distance: number) {
  const [x, z] = pointOnRoute(distance);
  const [backX, backZ] = pointOnRoute(distance - 0.1);
  const [frontX, frontZ] = pointOnRoute(distance + 0.1);
  const length = Math.hypot(frontX - backX, frontZ - backZ) || 1;
  return { x, z, sideX: (frontZ - backZ) / length, sideZ: -(frontX - backX) / length };
}

export function buildMap() {
  const b = createBuilder();
  // The line ends in a tunnel.
  b.extrude(archOutline(0.72, 0.78), 1.1, 0.06, { color: BASE }, { at: [-5.3, 0, 4], rotateY: Math.PI / 2 });
  b.extrude(archOutline(0.86, 0.86), 0.14, 0.04, { color: MID }, { at: [-4.34, 0, 4], rotateY: Math.PI / 2 });
  b.extrude(archOutline(0.56, 0.68), 0.03, 0.01, { color: INK }, { at: [-4.21, 0, 4], rotateY: Math.PI / 2 });
  const along = (y: number) => PATH.map(([x, z]): Point3 => [x, y, z]);
  b.tube(along(0.015), 0.24, { color: BASE }, { flat: 0.15 });
  for (let distance = 0.2; distance < ROUTE_LENGTH; distance += SLEEPER_GAP) {
    const { x, z, sideX, sideZ } = acrossRoute(distance);
    const end = (side: number): Point3 => [x + sideX * side * 0.18, 0.045, z + sideZ * side * 0.18];
    b.tube([end(-1), end(1)], 0.04, { color: MID }, { flat: 0.5 });
  }
  [-RAIL_GAP, RAIL_GAP].forEach((side) => {
    const rail = DISTANCES.map((distance): Point3 => {
      const { x, z, sideX, sideZ } = acrossRoute(distance);
      return [x + sideX * side, 0.075, z + sideZ * side];
    });
    b.tube(rail, 0.026, { color: WIRE }, { distances: DISTANCES });
  });
  [serverRack, museumKiosk, portals, launchPad, controlledDocuments, ledgers, spareParts].forEach((model) =>
    model(b),
  );
  return b.mesh;
}

/** A request rides in a small tram. Its nose points along +z so it can turn with the rail. */
export function buildTram() {
  const b = createBuilder();
  const level = { rotateY: Math.PI };
  b.box([0.3, 0.1, 0.66], 0.05, { color: INK }, { at: [0, 0.07, 0], ...level });
  b.box([0.4, 0.37, 0.86], 0.12, { color: ACCENT }, { at: [0, 0.12, 0], ...level });
  // Side windows, split by two pillars.
  [-0.19, 0, 0.19].forEach((z) =>
    b.box([0.415, 0.12, 0.16], 0.03, { color: INK }, { at: [0, 0.27, z], ...level }),
  );
  b.box([0.25, 0.14, 0.885], 0.05, { color: INK }, { at: [0, 0.27, 0], ...level });
  b.box([0.41, 0.03, 0.62], 0.012, { color: BASE }, { at: [0, 0.2, 0], ...level });
  b.box([0.24, 0.05, 0.56], 0.025, { color: BASE }, { at: [0, 0.465, 0], ...level });
  b.box([0.13, 0.04, 0.18], 0.018, { color: MID }, { at: [0, 0.505, -0.1], ...level });
  [-0.11, 0.11].forEach((x) => {
    b.sphere(0.032, { color: SUN }, { at: [x, 0.2, 0.415] });
    b.sphere(0.026, { color: CLAY }, { at: [x, 0.2, -0.418] });
  });
  return b.mesh;
}

const ROTOR_REACH = 0.3;
export const ROTOR_POSITIONS: Point3[] = [
  [ROTOR_REACH, 0.075, ROTOR_REACH],
  [ROTOR_REACH, 0.075, -ROTOR_REACH],
  [-ROTOR_REACH, 0.075, ROTOR_REACH],
  [-ROTOR_REACH, 0.075, -ROTOR_REACH],
];

/** A quadcopter with its nose along +z. The rotors are separate so they can spin. */
export function buildDrone() {
  const b = createBuilder();
  const stop = 3;
  const level = { rotateY: Math.PI };
  b.box([0.34, 0.17, 0.58], 0.085, { color: BASE, stop }, { at: [0, -0.08, 0], ...level });
  b.box([0.22, 0.09, 0.3], 0.045, { color: INK, stop }, { at: [0, 0.045, 0.03], ...level });
  b.sphere(0.03, { color: CLAY, stop }, { at: [0, 0.04, -0.28] });
  // Camera, slung under the nose.
  b.sphere(0.08, { color: INK, stop }, { at: [0, -0.08, 0.26] });
  b.sphere(0.042, { color: SKY, stop }, { at: [0, -0.085, 0.32] });
  ROTOR_POSITIONS.forEach(([x, y, z]) => {
    b.tube(
      [
        [x * 0.25, 0, z * 0.3],
        [x, 0.01, z],
      ],
      0.026,
      { color: BASE, stop },
    );
    b.cylinder(0.045, 0.085, 0.015, { color: INK, stop }, { at: [x, -0.03, z] });
    const ring = Array.from({ length: 13 }, (_, i): [number, number] => {
      const angle = (i / 12) * Math.PI * 2;
      return [0.172 + Math.sin(angle) * 0.015, y + Math.cos(angle) * 0.026];
    });
    b.lathe(ring, { color: SKY, stop }, { at: [x, 0, z] });
  });
  [-1, 1].forEach((side) => {
    b.tube(
      [
        [side * 0.1, -0.05, 0],
        [side * 0.16, -0.21, 0],
      ],
      0.014,
      { color: INK, stop },
    );
    b.tube(
      [
        [side * 0.16, -0.21, -0.15],
        [side * 0.16, -0.21, 0.15],
      ],
      0.016,
      { color: INK, stop },
    );
  });
  return b.mesh;
}

export function buildRotor() {
  const b = createBuilder();
  const stop = 3;
  b.cylinder(0.03, 0.035, 0.01, { color: INK, stop });
  [0, Math.PI / 2].forEach((rotateY) =>
    b.box([0.3, 0.012, 0.04], 0.006, { color: INK, stop }, { at: [0, 0.01, 0], rotateY: rotateY + 0.01 }),
  );
  return b.mesh;
}
