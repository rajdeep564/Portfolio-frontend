/* eslint-disable @next/next/no-img-element */
import { ArrowUpRight } from "lucide-react";
import ShowOnMap from "@/components/show-on-map";
import { STOPS } from "@/components/system-map/stops";
import { TechLogos } from "@/components/tech-logos";
import { cn } from "@/lib/utils";

function ProjectLinks({ stop }: { stop: number }) {
  const { label, project } = STOPS[stop];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {project.links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {link.label}
          <ArrowUpRight className="size-3.5" aria-hidden />
        </a>
      ))}
      <ShowOnMap stop={stop} label={label} />
    </div>
  );
}

/** The tram from the map, seen from above. */
function Tram() {
  return (
    <svg viewBox="0 0 24 52" className="h-13 w-6 drop-shadow-md" aria-hidden>
      <rect x="2" y="1" width="20" height="50" rx="7" className="fill-primary" />
      <path d="M6 9.5q6-4 12 0v3q-6-2-12 0z" className="fill-background" opacity="0.85" />
      <path d="M5.5 43.500q6.5 4.5 13 0v-4q-6.5 2.5-13 0z" className="fill-foreground" />
      <rect x="7" y="15.5" width="10" height="20" rx="3" className="fill-primary-foreground" />
      <rect x="9.5" y="19" width="5" height="7" rx="1.5" className="fill-primary" opacity="0.35" />
      <circle cx="6.5" cy="48" r="1.4" fill="#efb64f" />
      <circle cx="17.5" cy="48" r="1.4" fill="#efb64f" />
    </svg>
  );
}

/** Opens the case study, or the live site when there is none. */
function ProjectScreen({ stop }: { stop: number }) {
  const { label, project, screen } = STOPS[stop];
  const link = project.links.at(0);
  const frame = "block overflow-hidden rounded-xl border border-border bg-card shadow-xl shadow-black/8 dark:shadow-black/40";
  const image = (
    <img
      src={screen.src}
      alt={`${label} product screen`}
      width={1600}
      height={screen.height}
      loading="lazy"
      className="h-auto w-full"
    />
  );
  if (!link) return <div className={frame}>{image}</div>;
  return (
    <a
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label}: ${link.label}`}
      className={cn(
        frame,
        "transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-black/12",
      )}
    >
      {image}
    </a>
  );
}

export default function ProjectsSection() {
  return (
    <section id="projects" className="page-section">
      <h2 className="section-title reveal">Seven systems, up close</h2>
      <ol className="project-line relative mt-16 lg:mt-24">
        <div className="project-track absolute inset-y-0 left-0 w-6" aria-hidden>
          <div className="project-track-lit absolute inset-0" />
          <div className="project-tram absolute left-0 z-10">
            <Tram />
          </div>
        </div>
        {STOPS.map(({ label, proof, project, screen }, i) => (
          <li
            key={label}
            className="relative grid gap-8 pb-24 pl-10 last:pb-0 sm:pl-20 lg:grid-cols-12 lg:gap-12 lg:pb-36"
          >
            <span
              aria-hidden
              className="project-stop absolute left-7 top-20 rounded-full sm:top-28 lg:top-44"
            />
            <figure className="project-screen lg:col-span-7">
              <ProjectScreen stop={i} />
              {screen.note && (
                <figcaption className="mt-3 text-sm text-muted-foreground">
                  {screen.note}
                </figcaption>
              )}
            </figure>
            <div className="lg:col-span-5">
              <h3 className="reveal text-4xl font-semibold leading-none tracking-tighter text-balance sm:text-5xl">
                {label}
              </h3>
              <p className="reveal mt-4 text-lg text-muted-foreground text-pretty">
                {project.context === label ? project.title : project.context}
              </p>
              <p className="reveal mt-8 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
                {proof}
              </p>
              <p className="reveal mt-4 max-w-prose leading-relaxed text-muted-foreground text-pretty">
                {project.description}
              </p>
              <div className="reveal mt-8 flex flex-col gap-6">
                <TechLogos names={project.technologies} size="sm" />
                <ProjectLinks stop={i} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
