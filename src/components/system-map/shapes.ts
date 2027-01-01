type Point2 = [number, number];
export type Point3 = [number, number, number];

export type MeshData = {
  position: number[];
  normal: number[];
  color: number[];
  stop: number[];
  wire: number[];
  index: number[];
};

type Placement = { at?: Point3; rotateX?: number; rotateY?: number; rotateZ?: number };
type Look = { color: number; stop?: number };

const CORNER_STEPS = 4;
const SMOOTH_ANGLE = Math.cos(Math.PI / 5);

export const emptyMesh = (): MeshData => ({
  position: [],
  normal: [],
  color: [],
  stop: [],
  wire: [],
  index: [],
});

const normalize = ([x, y, z]: Point3): Point3 => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/** Collects shapes into one mesh, so the whole map is a single draw call. */
export function createBuilder(mesh: MeshData = emptyMesh()) {
  let transform = (point: Point3): Point3 => point;
  let rotate = (point: Point3): Point3 => point;
  let look: Required<Look> = { color: 0, stop: -1 };

  function begin(
    { color, stop = -1 }: Look,
    { at = [0, 0, 0], rotateX = 0, rotateY = 0, rotateZ = 0 }: Placement,
  ) {
    look = { color, stop };
    const [cx, sx, cy, sy, cz, sz] = [rotateX, rotateY, rotateZ].flatMap((angle) => [
      Math.cos(angle),
      Math.sin(angle),
    ]);
    rotate = ([x, y, z]) => {
      const [x1, y1] = [x * cz - y * sz, x * sz + y * cz];
      const [y2, z2] = [y1 * cx - z * sx, y1 * sx + z * cx];
      return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
    };
    transform = (point) => {
      const [x, y, z] = rotate(point);
      return [x + at[0], y + at[1], z + at[2]];
    };
  }

  function vertex(point: Point3, normal: Point3, wire = -1) {
    mesh.position.push(...transform(point));
    mesh.normal.push(...rotate(normal));
    mesh.color.push(look.color);
    mesh.stop.push(look.stop);
    mesh.wire.push(wire);
    return mesh.position.length / 3 - 1;
  }

  /** Joins rows of vertices into a surface. */
  function grid(rows: number, columns: number, at: (row: number, column: number) => number) {
    const ids = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: columns }, (_, column) => at(row, column)),
    );
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const [a, b, c, d] = [
          ids[row][column],
          ids[row][column + 1],
          ids[row + 1][column + 1],
          ids[row + 1][column],
        ];
        mesh.index.push(a, b, c, a, c, d);
      }
    }
  }

  /** A box with rounded edges, standing on y = 0. Only the sides the camera can see are built. */
  function box(size: Point3, radius: number, color: Look, placement: Placement = {}) {
    begin(color, placement);
    const half = size.map((length) => length / 2) as Point3;
    const r = Math.min(radius, ...half);
    const stops = (axis: number) => {
      const near = Array.from({ length: CORNER_STEPS + 1 }, (_, i) => -half[axis] + (r * i) / CORNER_STEPS);
      return [...near, ...near.map((value) => -value).reverse()];
    };
    const faces =
      placement.rotateX || placement.rotateY || placement.rotateZ ? [0, 1, 2, 3, 4, 5] : [0, 1, 2];
    faces.forEach((face) => {
      const axis = face % 3;
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      const [stopsU, stopsV] = [stops(u), stops(v)];
      grid(stopsU.length, stopsV.length, (row, column) => {
        const surface: Point3 = [0, 0, 0];
        surface[axis] = face < 3 ? half[axis] : -half[axis];
        surface[u] = stopsU[row];
        surface[v] = stopsV[column];
        const inner = surface.map((value, i) =>
          Math.min(Math.max(value, r - half[i]), half[i] - r),
        ) as Point3;
        const normal = normalize([surface[0] - inner[0], surface[1] - inner[1], surface[2] - inner[2]]);
        return vertex(
          [inner[0] + normal[0] * r, inner[1] + normal[1] * r + half[1], inner[2] + normal[2] * r],
          normal,
        );
      });
    });
  }

  /** Spins a profile of [radius, height] points around the y axis. */
  function lathe(profile: Point2[], color: Look, placement: Placement = {}, segments = 40) {
    begin(color, placement);
    const normals = profile.map((_, i): Point2 => {
      const [fromR, fromY] = profile[Math.max(i - 1, 0)];
      const [toR, toY] = profile[Math.min(i + 1, profile.length - 1)];
      const length = Math.hypot(toR - fromR, toY - fromY) || 1;
      return [(toY - fromY) / length, (fromR - toR) / length];
    });
    grid(profile.length, segments + 1, (row, column) => {
      const angle = (column / segments) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const [radius, y] = profile[row];
      return vertex(
        [radius * cos, y, radius * sin],
        [normals[row][0] * cos, normals[row][1], normals[row][0] * sin],
      );
    });
  }

  /** A disc or column with softly rounded rims. */
  function cylinder(radius: number, height: number, bevel: number, color: Look, placement: Placement = {}) {
    const arc = (centerR: number, centerY: number, from: number) =>
      Array.from({ length: CORNER_STEPS + 1 }, (_, i): Point2 => {
        const angle = from + (i / CORNER_STEPS) * (Math.PI / 2);
        return [centerR + Math.cos(angle) * bevel, centerY + Math.sin(angle) * bevel];
      });
    const rim = radius - bevel;
    lathe(
      [...arc(rim, bevel, -Math.PI / 2), ...arc(rim, height - bevel, 0), [rim * 0.98, height], [0, height]],
      color,
      placement,
    );
  }

  function sphere(radius: number, color: Look, placement: Placement = {}, squash = 1) {
    const profile = Array.from({ length: 15 }, (_, i): Point2 => {
      const angle = -Math.PI / 2 + (i / 14) * Math.PI;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius * squash];
    });
    lathe(profile, color, placement, 24);
  }

  /** Pushes a flat outline forward along z, with a soft front edge. */
  function extrude(outline: Point2[], depth: number, bevel: number, color: Look, placement: Placement = {}) {
    begin(color, placement);
    const count = outline.length;
    const center = outline.reduce(([x, y], point): Point2 => [x + point[0] / count, y + point[1] / count], [
      0, 0,
    ] as Point2);
    const reach = Math.max(...outline.map(([x, y]) => Math.hypot(x - center[0], y - center[1])));
    const inset = ([x, y]: Point2): Point2 => [
      x + (center[0] - x) * (bevel / reach),
      y + (center[1] - y) * (bevel / reach),
    ];
    const edges = outline.map(([x, y], i): Point2 => {
      const [nextX, nextY] = outline[(i + 1) % count];
      const length = Math.hypot(nextX - x, nextY - y) || 1;
      return [(nextY - y) / length, (x - nextX) / length];
    });
    const soften = (edge: number, neighbour: number): Point3 => {
      const [a, b] = [edges[edge], edges[(neighbour + count) % count]];
      const smooth = a[0] * b[0] + a[1] * b[1] > SMOOTH_ANGLE;
      return smooth ? normalize([a[0] + b[0], a[1] + b[1], 0]) : [a[0], a[1], 0];
    };
    outline.forEach((from, i) => {
      const to = outline[(i + 1) % count];
      const [startNormal, endNormal] = [soften(i, i - 1), soften(i, i + 1)];
      const rings: [Point2, Point2, number, Point3, Point3][] = [
        [from, to, 0, startNormal, endNormal],
        [from, to, depth - bevel, startNormal, endNormal],
        [inset(from), inset(to), depth, [0, 0, 1], [0, 0, 1]],
      ];
      grid(3, 2, (row, column) => {
        const [start, end, z, normalA, normalB] = rings[row];
        const [x, y] = column ? end : start;
        return vertex([x, y, z], column ? normalB : normalA);
      });
    });
    const middle = vertex([...center, depth], [0, 0, 1]);
    const rim = outline.map((point) => vertex([...inset(point), depth], [0, 0, 1]));
    rim.forEach((id, i) => mesh.index.push(middle, id, rim[(i + 1) % count]));
  }

  /** A round cable along a path. Distances let the shader light it up as trams pass. */
  function tube(
    path: Point3[],
    radius: number,
    color: Look,
    {
      distances,
      flat = 1,
      placement = {},
    }: { distances?: number[]; flat?: number; placement?: Placement } = {},
  ) {
    begin(color, placement);
    const sides = 10;
    grid(path.length, sides + 1, (row, column) => {
      const before = path[Math.max(row - 1, 0)];
      const after = path[Math.min(row + 1, path.length - 1)];
      const forward = normalize([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
      const side = normalize([forward[2], 0, -forward[0]]);
      const up: Point3 = [
        forward[1] * side[2] - forward[2] * side[1],
        forward[2] * side[0] - forward[0] * side[2],
        forward[0] * side[1] - forward[1] * side[0],
      ];
      const angle = (column / sides) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle) * flat];
      const offset = [0, 1, 2].map((i) => side[i] * cos + up[i] * sin) as Point3;
      const [x, y, z] = path[row];
      return vertex(
        [x + offset[0] * radius, y + offset[1] * radius, z + offset[2] * radius],
        normalize([0, 1, 2].map((i) => side[i] * cos * flat + up[i] * Math.sin(angle)) as Point3),
        distances?.[row],
      );
    });
  }

  return { mesh, box, cylinder, sphere, lathe, extrude, tube };
}

export type Builder = ReturnType<typeof createBuilder>;

/** A doorway outline: straight sides with a round top. */
export function archOutline(width: number, height: number): Point2[] {
  const r = width / 2;
  const top = Array.from({ length: 21 }, (_, i): Point2 => {
    const angle = (i / 20) * Math.PI;
    return [Math.cos(angle) * r, height - r + Math.sin(angle) * r];
  });
  return [[-r, 0], [r, 0], ...top];
}

export function gearOutline(radius: number, teeth: number): Point2[] {
  const inner = radius * 0.78;
  return Array.from({ length: teeth * 4 }, (_, i): Point2 => {
    const angle = ((i + [0, 0.2, 0, 0.2][i % 4] - 0.5) / (teeth * 4)) * Math.PI * 2;
    const r = i % 4 < 2 ? radius : inner;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
}
