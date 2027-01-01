import { ArrowUpRight } from "lucide-react";
import { DATA } from "@/data/resume";

const { featured, sites, partner } = DATA.clientWork;

export default function ClientWorkSection() {
  return (
    <section id="client-work" className="page-section">
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
        <h2 className="section-title reveal lg:col-span-7">Websites I&apos;ve shipped for clients</h2>
        <p className="reveal max-w-md self-end text-lg leading-relaxed text-muted-foreground text-pretty lg:col-span-5">
          I design and build sites for businesses, then handle their SEO and digital marketing so
          people can find them.
        </p>
      </div>
      <ul className="mt-16 border-b border-border">
        {[featured, ...sites].map((site) => (
          <li key={site.href} className="border-t border-border">
            <a
              href={site.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group reveal grid gap-3 py-8 lg:grid-cols-12 lg:items-baseline lg:gap-10"
            >
              <span className="flex items-center gap-3 text-3xl font-semibold tracking-tighter transition-[color,translate] duration-300 group-hover:translate-x-2 group-hover:text-primary sm:text-4xl lg:col-span-5">
                {site.name}
                <ArrowUpRight className="size-6 flex-none text-primary transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="max-w-prose leading-relaxed text-muted-foreground text-pretty lg:col-span-7">
                {site.description}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="reveal mt-10 max-w-prose text-lg leading-relaxed text-pretty">
        I&apos;m also a partner at{" "}
        <a
          href={partner.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-4"
        >
          {partner.name}
        </a>
        , which builds custom AI agents and software for agencies, professional services and
        e-commerce brands.
      </p>
    </section>
  );
}
