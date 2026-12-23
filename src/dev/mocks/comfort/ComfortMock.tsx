import type { ReactNode } from "react";

import { Note, Segmented } from "@/components/system";
import { cn } from "@/lib/utils";
import { PHONE_SIZES, type PhoneSize } from "../../phoneSizes";
import { DesktopShell } from "./DesktopShell";
import { useComfortParams, type Variant } from "./model";
import { PhoneShell } from "./PhoneShell";
import { THEME_IDS, isDarkTheme, themeLabel, themeStyle, type ThemeId } from "./themes";

function ThemeScope({ theme, className, children }: { theme: ThemeId; className?: string; children: ReactNode }) {
  // `dark` here, not on <html>, so `dark:` variants inside follow the mock's theme alone.
  return (
    <div style={themeStyle(theme)} className={cn(isDarkTheme(theme) && "dark", "bg-bg text-ink", className)}>
      {children}
    </div>
  );
}

/** A comfort variant: the phone shell alone under `?bare` (the phone frame's iframe, or a real
 * phone), otherwise a toolbar with the desktop shell beside a phone-sized iframe. */
export function ComfortMock({ variant }: { variant: Variant }) {
  const p = useComfortParams();

  if (p.bare) {
    return (
      <ThemeScope theme={p.theme}>
        <PhoneShell variant={variant} theme={p.theme} onTheme={p.setTheme} pin={p.pin} onPin={p.setPin} at={p.at} />
      </ThemeScope>
    );
  }

  const size = PHONE_SIZES[p.size];
  const phoneParams = new URLSearchParams(p.params);
  phoneParams.set("bare", "");
  phoneParams.set("theme", p.theme);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 md:px-8">
        <span className="text-body font-medium text-ink">
          {variant.id}: {variant.name}
        </span>
        <Segmented
          label="Theme"
          value={p.theme}
          onChange={p.setTheme}
          options={THEME_IDS.map((t) => ({ value: t, label: themeLabel(t) }))}
        />
        <Segmented
          label="Phone size"
          value={p.size}
          onChange={(s: PhoneSize) => p.setSize(s)}
          options={(Object.keys(PHONE_SIZES) as PhoneSize[]).map((s) => ({
            value: s,
            label: `${PHONE_SIZES[s].label} ${PHONE_SIZES[s].width}`,
          }))}
        />
        <Note className="basis-full">
          <b className="font-medium text-ink">Phone:</b> {variant.gestures} <b className="font-medium text-ink">Desktop:</b>{" "}
          {variant.desktop}
        </Note>
      </div>
      <div className="flex min-h-0 flex-1 items-start gap-4 overflow-auto bg-sidebar p-4">
        <section className="flex min-w-3xl flex-1 flex-col gap-1.5">
          <h2 className="text-meta text-muted-foreground">Desktop</h2>
          <ThemeScope theme={p.theme} className="overflow-hidden rounded-xl border border-line">
            <div style={{ height: size.height }}>
              <DesktopShell variant={variant} pin={p.pin} />
            </div>
          </ThemeScope>
        </section>
        <section className="flex flex-none flex-col gap-1.5">
          <h2 className="text-meta text-muted-foreground">
            Phone, {size.width} by {size.height}
          </h2>
          <iframe
            key={phoneParams.toString()}
            title={`Comfort ${variant.id} on a phone`}
            src={`/dev/mocks/comfort/${variant.id}?${phoneParams}`}
            style={{ width: size.width, height: size.height }}
            className="rounded-xl border border-line bg-bg"
          />
        </section>
      </div>
    </div>
  );
}
