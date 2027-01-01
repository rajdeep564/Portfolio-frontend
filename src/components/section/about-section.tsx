/* eslint-disable @next/next/no-img-element */
import { TechLogos } from "@/components/tech-logos";
import { DATA } from "@/data/resume";

export default function AboutSection() {
  return (
    <section id="about" className="page-section">
      <div className="grid gap-10 lg:grid-cols-12">
        <img
          src={DATA.avatarUrl}
          alt=""
          width={640}
          height={640}
          loading="lazy"
          className="reveal w-full max-w-md rounded-3xl lg:col-span-5"
        />
        <div className="self-center lg:col-span-7">
          <h2 className="section-title reveal">About me</h2>
          <p className="reveal mt-8 max-w-prose text-lg leading-relaxed text-pretty">{DATA.summary}</p>
        </div>
      </div>

      <h2 className="reveal mt-28 text-3xl font-semibold tracking-tighter sm:text-4xl">What I work with</h2>
      <div className="mt-12 grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {DATA.skills.map((group) => (
          <div key={group.category} className="reveal">
            <h3 className="text-lg font-semibold tracking-tight">{group.category}</h3>
            <p className="mb-5 mt-1 max-w-xs text-sm text-muted-foreground text-pretty">{group.joke}</p>
            <TechLogos names={group.items} />
          </div>
        ))}
      </div>

      <div className="mt-28 grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="reveal lg:col-span-7">
          <h2 className="text-3xl font-semibold tracking-tighter sm:text-4xl">Education</h2>
          {DATA.education.map((education) => (
            <a
              key={education.school}
              href={education.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-8 flex items-start gap-5"
            >
              <img
                src={education.logoUrl}
                alt=""
                loading="lazy"
                className="size-14 flex-none rounded-xl border border-border bg-white object-contain p-1.5"
              />
              <span>
                <span className="block text-lg font-medium leading-snug group-hover:text-primary">
                  {education.school}
                </span>
                <span className="mt-1 block text-muted-foreground">{education.degree}</span>
                <span className="mt-1 block text-sm tabular-nums text-muted-foreground">
                  {education.start} to {education.end}
                </span>
              </span>
            </a>
          ))}
        </div>
        <div className="reveal lg:col-span-5">
          <h2 className="text-3xl font-semibold tracking-tighter sm:text-4xl">Certifications</h2>
          <ul className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {DATA.certifications.map((certification) => (
              <li key={certification}>{certification}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
