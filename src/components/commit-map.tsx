import { DATA } from "@/data/resume";

// Seven rows, like the days on a GitHub contribution graph. The name below finishes the sentence.
const ROWS = [
  "............................",
  "..#..#.###.....###.#.#...#..",
  "..#..#..#.......#..#.##.##..",
  "..####..#.......#....#.#.#..",
  "..#..#..#.......#....#...#..",
  "..#..#.###.#...###...#...#..",
  "...........#................",
];
const CELL = 9;
const STEP = 12;
const COLUMN_DELAY_MS = 35;

/** A small commit map that spells "HI, I'M" and links to GitHub. */
export default function CommitMap() {
  return (
    <a
      href={DATA.contact.social.GitHub.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${DATA.name} on GitHub`}
      className="mb-7 block w-fit rounded-md"
    >
      <svg
        viewBox={`0 0 ${ROWS[0].length * STEP - (STEP - CELL)} ${ROWS.length * STEP - (STEP - CELL)}`}
        className="commit-map h-auto w-[17rem] max-w-full"
        aria-hidden
      >
        {ROWS.flatMap((row, y) =>
          [...row].map((mark, x) => (
            <rect
              key={`${x}-${y}`}
              x={x * STEP}
              y={y * STEP}
              width={CELL}
              height={CELL}
              rx={2}
              // Uneven greens, the way real weeks look.
              data-level={mark === "#" ? 1 + ((x * 7 + y * 5) % 3) : 0}
              style={{ animationDelay: `${300 + x * COLUMN_DELAY_MS}ms` }}
            />
          ))
        )}
      </svg>
    </a>
  );
}
