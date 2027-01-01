import { ModeToggle } from "@/components/mode-toggle";
import { DATA } from "@/data/resume";

const { GitHub, LinkedIn } = DATA.contact.social;

export default function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 bg-background">
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-6 text-sm font-medium sm:gap-6 lg:px-10 [&_a:hover]:text-primary"
      >
        <a href="#hero" className="mr-auto tracking-tight">
          Rajdeep
        </a>
        <a href="#projects">Projects</a>
        <a href="#work">Work</a>
        <a href="#about" className="hidden sm:inline">About</a>
        <a href="#contact">Contact</a>
        <a href={GitHub.url} target="_blank" rel="noopener noreferrer" className="hidden sm:inline">
          GitHub
        </a>
        <a href={LinkedIn.url} target="_blank" rel="noopener noreferrer" className="hidden sm:inline">
          LinkedIn
        </a>
        <ModeToggle className="size-8 cursor-pointer p-2 text-foreground" />
      </nav>
    </header>
  );
}
