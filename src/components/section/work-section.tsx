import { DATA } from "@/data/resume";

export default function WorkSection() {
  return (
    <section id="work" className="page-section">
      <h2 className="section-title reveal">Where I&apos;ve worked</h2>
      <div className="mt-16">
        {DATA.work.map((work) => (
          <article
            key={work.company}
            className="grid gap-6 border-t border-border py-12 lg:grid-cols-12 lg:gap-10"
          >
            <div className="reveal lg:col-span-5">
              <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{work.company}</h3>
              <p className="mt-2 text-muted-foreground">{work.title}</p>
              <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                {work.start} to {work.end === "Present" ? "now" : work.end}
              </p>
            </div>
            <ul className="space-y-5 lg:col-span-7">
              {work.highlights.map((highlight) => (
                <li key={highlight} className="reveal max-w-prose leading-relaxed text-pretty">
                  {highlight}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
