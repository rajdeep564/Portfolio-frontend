import { DATA } from "@/data/resume";

// One stop per project, in the same order as DATA.projects. Screens are 1600px wide.
// "note" is the caption. The redrawn screens come from design/screens.
const DETAILS = [
  {
    label: "WildMind AI",
    step: "Your prompt is routed to one of 4 AI providers.",
    proof: "2,000+ requests a day",
    screen: { src: "/projects/wildmind-ai.webp", height: 782, note: "" },
  },
  {
    label: "Vachanamrut AI",
    step: "A museum visitor asks a question and gets a cited answer.",
    proof: "3 languages, running 24/7",
    screen: {
      src: "/projects/vachanamrut-ai.webp",
      height: 820,
      note: "Earlier version. It now runs on Claude in 3 languages.",
    },
  },
  {
    label: "Kofeko",
    step: "A hiring update reaches the recruiter in real time.",
    proof: "3 portals on one platform",
    screen: { src: "/projects/kofeko.webp", height: 820, note: "" },
  },
  {
    label: "Flybit",
    step: "A drone show goes from booking to flight permission to bill.",
    proof: "11 modules with role-based access",
    screen: { src: "/projects/flybit.webp", height: 744, note: "Screen redrawn with sample data" },
  },
  {
    label: "AC-QMS",
    step: "Every change to a pharma record is checked and logged.",
    proof: "Audit logging down to each field",
    screen: { src: "/projects/ac-qms.webp", height: 821, note: "" },
  },
  {
    label: "Unified Accounting",
    step: "One invoice stays in sync across 4 accounting tools.",
    proof: "1,000+ sync events a day",
    screen: {
      src: "/projects/unified-accounting.webp",
      height: 720,
      note: "Screen redrawn with sample data",
    },
  },
  {
    label: "3nStar",
    step: "Spare parts are imported, counted and matched with QuickBooks.",
    proof: "5,000+ SKUs tracked",
    screen: { src: "/projects/3nstar.webp", height: 750, note: "" },
  },
] as const;

export const STOPS = DETAILS.map((detail, index) => ({
  ...detail,
  project: DATA.projects[index],
}));
