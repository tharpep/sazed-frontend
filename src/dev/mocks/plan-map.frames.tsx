const VARIANTS = ["forward", "p29", "agent-stack", "worst", "empty", "card"];

const FRAMES = [
  { name: "Phone", width: 390, height: 780 },
  { name: "Desktop", width: 1280, height: 800 },
];

export default function Mock() {
  return (
    <div className="h-full overflow-auto bg-shell p-4">
      <div className="flex w-max flex-col gap-8">
        {VARIANTS.map((v) => (
          <section key={v} className="flex flex-col gap-2">
            <h2 className="text-title font-medium text-ink">
              <a href={`/dev/mocks/plan-map/${v}`} className="hover:underline">
                {v}
              </a>
            </h2>
            <div className="flex items-start gap-4">
              {FRAMES.map((f) => (
                <figure key={f.name} className="flex flex-col gap-1">
                  <figcaption className="font-mono text-caption text-muted-foreground">
                    {f.name} · {f.width}
                  </figcaption>
                  <iframe
                    title={`${v}, ${f.name}`}
                    src={`/dev/mocks/plan-map/${v}?bare`}
                    loading="lazy"
                    style={{ width: f.width, height: f.height }}
                    className="flex-none rounded-xl border border-line bg-bg"
                  />
                </figure>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
