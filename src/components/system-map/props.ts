import type { Transform } from "ogl";
import { ACCENT, BASE, CARD, CLAY, INK, SKY, SUN } from "@/components/system-map/models";
import { createBuilder, gearOutline, type MeshData, type Point3 } from "@/components/system-map/shapes";

/** A moving part. It lives inside its building, so positions are measured from the stop. */
export type Prop = {
  stop: number;
  mesh: MeshData;
  at: Point3;
  move: (part: Transform, time: number) => void;
};

/** Goes smoothly from 0 to 1 between two moments. */
export function ramp(time: number, from: number, to: number) {
  const t = Math.min(Math.max((time - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

const HIDDEN = 0.001;

function coolingFans(): Prop[] {
  const stop = 0;
  const b = createBuilder();
  b.cylinder(0.06, 0.05, 0.015, { color: INK, stop });
  [0, Math.PI / 3, (Math.PI * 2) / 3].forEach((turn) =>
    b.box([0.42, 0.02, 0.055], 0.01, { color: BASE, stop }, { at: [0, 0.01, 0], rotateY: turn + 0.01 }),
  );
  return [-0.3, 0.3].map((x, i) => ({
    stop,
    mesh: b.mesh,
    at: [x, 2.1, 0],
    move: (part, time) => {
      part.rotation.y = time * (i ? -3.2 : 3.2);
    },
  }));
}

/** Each request goes to one of four providers, so one of the four units lights up. */
function routingLight(): Prop {
  const stop = 0;
  const order = [0, 2, 1, 3];
  const b = createBuilder();
  b.box([0.5, 0.05, 0.03], 0.015, { color: SUN, stop }, { at: [0.25, 0, 0] });
  return {
    stop,
    mesh: b.mesh,
    at: [-0.05, 0, 0.655],
    move: (part, time) => {
      const beat = time / 1.5;
      const t = beat % 1;
      part.position.y = 0.47 + order[Math.floor(beat) % order.length] * 0.42;
      part.scale.x = Math.max(ramp(t, 0, 0.35) - ramp(t, 0.7, 0.95), HIDDEN);
    },
  };
}

/** The kiosk writes its answer one line at a time. */
function answerLines(): Prop[] {
  const stop = 1;
  const tilt = -0.16;
  return [0.5, 0.36].map((length, i) => {
    const b = createBuilder();
    b.box([length, 0.055, 0.02], 0.01, { color: INK, stop }, { at: [length / 2, 0, 0] });
    const [y, z] = [0.2 - i * 0.12, 0.024];
    return {
      stop,
      mesh: b.mesh,
      at: [
        -0.33,
        0.87 + y * Math.cos(tilt) - z * Math.sin(tilt),
        0.07 + y * Math.sin(tilt) + z * Math.cos(tilt),
      ],
      move: (part, time) => {
        const t = time % 6;
        part.rotation.x = tilt;
        part.scale.x = Math.max(ramp(t, 0.3 + i * 0.6, 1 + i * 0.6) - ramp(t, 5.3, 5.7), HIDDEN);
      },
    };
  });
}

/** Three people, one for each portal. They hop when news arrives. */
function visitors(): Prop[] {
  const stop = 2;
  return [INK, CLAY, SKY].map((color, i) => {
    const b = createBuilder();
    b.lathe(
      [
        [0.1, 0],
        [0.115, 0.03],
        [0.1, 0.12],
        [0.06, 0.23],
        [0, 0.26],
      ],
      { color, stop },
      {},
      24,
    );
    b.sphere(0.085, { color: CARD, stop }, { at: [0, 0.3, 0] });
    return {
      stop,
      mesh: b.mesh,
      at: [(i - 1) * 0.66 + 0.16, 0.14, 0.55],
      move: (part, time) => {
        const t = (time + 2 - i * 0.28) % 4;
        const hop = t < 0.9 ? Math.abs(Math.sin((t / 0.9) * Math.PI * 2)) * (1 - t * 0.6) : 0;
        part.position.y = 0.14 + hop * 0.17;
      },
    };
  });
}

/** The stamp presses down, and a fresh approval seal appears under it. */
function approval(): Prop[] {
  const stop = 4;
  const paper = 0.73;
  const [sealX, sealZ] = [0.22, 0.34];
  const [restX, restZ] = [-0.3, -0.42];
  const cycle = (time: number) => (time + 3.2) % 6;

  const seal = createBuilder();
  seal.cylinder(0.3, 0.07, 0.03, { color: ACCENT, stop });
  // Lined up with the axes, these two strokes read as a tick from the camera's angle.
  seal.box([0.17, 0.035, 0.07], 0.014, { color: BASE, stop }, { at: [-0.06, 0.06, 0.085] });
  seal.box([0.07, 0.035, 0.3], 0.014, { color: BASE, stop }, { at: [0.045, 0.06, -0.03] });

  const stamp = createBuilder();
  stamp.cylinder(0.23, 0.12, 0.03, { color: CLAY, stop });
  stamp.lathe(
    [
      [0.17, 0.11],
      [0.14, 0.16],
      [0.07, 0.2],
      [0.06, 0.34],
    ],
    { color: INK, stop },
  );
  stamp.sphere(0.135, { color: INK, stop }, { at: [0, 0.43, 0] });

  return [
    {
      stop,
      mesh: seal.mesh,
      at: [sealX, paper, sealZ],
      move: (part, time) => {
        const t = cycle(time);
        const pop = t > 3.3 ? 1 + Math.exp(-(t - 3.3) * 5) * Math.sin((t - 3.3) * 14) * 0.16 : 1;
        part.scale.set(Math.max(t < 3.2 ? 1 - ramp(t, 1.5, 1.8) : pop, HIDDEN));
      },
    },
    {
      stop,
      mesh: stamp.mesh,
      at: [restX, paper, restZ],
      move: (part, time) => {
        const t = cycle(time);
        const over = ramp(t, 2.1, 2.9) - ramp(t, 3.7, 4.5);
        const lift = ramp(t, 2, 2.5) - ramp(t, 3, 3.2) + ramp(t, 3.4, 3.8) - ramp(t, 4.2, 4.6);
        part.position.set(
          restX + (sealX - restX) * over,
          paper + lift * 0.42,
          restZ + (sealZ - restZ) * over,
        );
      },
    },
  ];
}

/** Entries cross between the two ledgers, one in each direction. */
function syncedEntries(): Prop[] {
  const stop = 5;
  const b = createBuilder();
  b.sphere(0.1, { color: BASE, stop });
  return [1, -1].map((direction) => ({
    stop,
    mesh: b.mesh,
    at: [0, 0, 0.14 * direction],
    move: (part, time) => {
      const t = (time / 2.6 + (direction > 0 ? 0 : 0.5)) % 1;
      const angle = Math.PI * (direction > 0 ? 1 - t : t);
      part.position.x = Math.cos(angle) * 0.68;
      part.position.y = 0.9 + Math.sin(angle) * 0.5;
      part.scale.set(Math.max(Math.min(ramp(t, 0, 0.15), 1 - ramp(t, 0.85, 1)), HIDDEN));
    },
  }));
}

function gears(): Prop[] {
  const stop = 6;
  const speed = 0.55;
  const [bigTeeth, smallTeeth] = [9, 6];
  const gear = (radius: number, teeth: number, color: number) => {
    const b = createBuilder();
    b.extrude(gearOutline(radius, teeth), 0.16, 0.03, { color, stop });
    b.cylinder(radius * 0.4, 0.05, 0.02, { color: BASE, stop }, { at: [0, 0, 0.14], rotateX: Math.PI / 2 });
    b.cylinder(radius * 0.16, 0.04, 0.015, { color: INK, stop }, { at: [0, 0, 0.18], rotateX: Math.PI / 2 });
    return b.mesh;
  };
  const [bigX, bigY] = [0.36, 0.59];
  const [smallX, smallY] = [-0.26, 0.45];
  // Turns the small gear so its teeth fall into the gaps of the big one.
  const facing = Math.atan2(smallY - bigY, smallX - bigX);
  const bigTooth = ((facing - (0.1 * Math.PI * 2) / (bigTeeth * 4)) * bigTeeth) / (Math.PI * 2);
  const phase =
    facing + Math.PI - (0.1 * Math.PI * 2) / (smallTeeth * 4) - ((0.5 - bigTooth) * Math.PI * 2) / smallTeeth;
  return [
    {
      stop,
      mesh: gear(0.42, bigTeeth, CLAY),
      at: [bigX, bigY, 0.28],
      move: (part, time) => {
        part.rotation.z = time * speed;
      },
    },
    {
      stop,
      mesh: gear(0.28, smallTeeth, SKY),
      at: [smallX, smallY, 0.28],
      move: (part, time) => {
        part.rotation.z = phase - (time * speed * bigTeeth) / smallTeeth;
      },
    },
  ];
}

/** Small lamps chase each other around the landing pad. */
function padLights(): Prop[] {
  const stop = 3;
  const count = 8;
  const b = createBuilder();
  b.sphere(0.05, { color: SUN, stop });
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    return {
      stop,
      mesh: b.mesh,
      at: [Math.cos(angle) * 0.92, 0.13, Math.sin(angle) * 0.92],
      move: (part, time) => {
        const t = (time * 0.6 - i / count + 8) % 1;
        part.scale.set(0.7 + 0.6 * (1 - ramp(t, 0, 0.5)));
      },
    };
  });
}

export const buildProps = (): Prop[] => [
  ...coolingFans(),
  routingLight(),
  ...answerLines(),
  ...visitors(),
  ...padLights(),
  ...approval(),
  ...syncedEntries(),
  ...gears(),
];
