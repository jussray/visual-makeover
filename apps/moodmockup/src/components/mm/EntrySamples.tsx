import { BookOpen, Check, ChevronRight, Headphones, Heart, Home, Leaf, Search, Signal, Sprout, Sun, Wifi } from "lucide-react";

const samples = [
  { name: "Grow together", category: "Community garden", icon: Leaf, title: "A little greener, together.", action: "Find a garden", items: ["Saturday seed swap", "Your neighborhood plot"], metric: "12 gardens nearby", theme: "bg-primary text-primary-foreground" },
  { name: "Chapter", category: "Reading companion", icon: BookOpen, title: "Make room for a good story.", action: "Continue reading", items: ["The evening reading list", "Notes worth keeping"], metric: "4 books this month", theme: "bg-accent text-accent-foreground" },
  { name: "Small steps", category: "Daily wellbeing", icon: Sun, title: "Today, at your own pace.", action: "Start a mindful minute", items: ["A moment to breathe", "An afternoon walk"], metric: "5 days of small wins", theme: "bg-secondary text-secondary-foreground" },
] as const;

/** Static illustrative output; never inserted into the board or sent to AI. */
export function EntrySamples() {
  return (
    <section aria-labelledby="sample-heading" className="border-y border-border py-6">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="sample-heading" className="text-3xl">A glimpse of what you can create</h2>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Illustrative samples · not your generated results</p>
      </div>
      <ul className="grid gap-6 md:grid-cols-3">
        {samples.map((sample) => {
          const Icon = sample.icon;
          return (
            <li key={sample.name} className="min-w-0">
              <figure className="mx-auto w-full max-w-[252px]">
                <div role="img" aria-label={`${sample.category} mobile mockup: ${sample.title} ${sample.action}.`} className="h-[430px] overflow-hidden rounded-[32px] border-[6px] border-foreground bg-background shadow-lg">
                  <div aria-hidden="true" className="flex h-full flex-col font-sans">
                    <div className="flex items-center justify-between px-4 pb-2 pt-3 text-[10px] font-bold"><span>9:41</span><span className="flex gap-1"><Signal className="size-3" /><Wifi className="size-3" /></span></div>
                    <div className="flex items-center justify-between px-4 py-2"><span className="text-sm font-bold">{sample.name}</span><Icon className="size-5" /></div>
                    <div className={`mx-3 mt-2 rounded-lg p-4 ${sample.theme}`}>
                      <Icon className="mb-3 size-7" />
                      <p className="text-xl font-bold leading-tight">{sample.title}</p>
                      <div className="mt-4 flex items-center justify-between border-t border-current/30 pt-3 text-[11px] font-bold"><span>{sample.action}</span><ChevronRight className="size-4 shrink-0" /></div>
                    </div>
                    <p className="px-4 py-4 text-[11px] font-semibold text-muted-foreground">{sample.metric}</p>
                    <div className="mx-3 space-y-2">
                      {sample.items.map((item, i) => <div key={item} className="flex items-center gap-2 rounded-lg bg-card px-3 py-3 text-[11px] font-semibold"><span className="text-primary">{i === 0 ? <Check className="size-4" /> : <Heart className="size-4" />}</span><span>{item}</span></div>)}
                    </div>
                    <div className="mt-auto flex justify-around border-t border-border px-3 py-3 text-muted-foreground"><Home className="size-4 text-primary" /><Search className="size-4" />{sample.name === "Chapter" ? <Headphones className="size-4" /> : <Sprout className="size-4" />}</div>
                  </div>
                </div>
                <figcaption className="mt-3 text-center"><span className="block text-sm font-semibold">{sample.name}</span><span className="text-xs text-muted-foreground">{sample.category}</span></figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </section>
  );
}