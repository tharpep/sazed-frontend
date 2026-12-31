---
name: Sazed
description: The Sazed console, a calm work tool for a personal agent and homelab.
direction: D, hybrid (picked 2026-11-05). Graphite's type and rows, with Paper's plain sentences and Instrument's numbers. Replaces the rose "Quiet Study" seed. Surfaces are paper light and warm dark (picked 2026-11-30).
colors:
  bg: { light: "oklch(0.972 0.007 85)", dark: "oklch(0.185 0.007 70)" }
  shell: { light: "oklch(0.935 0.008 85)", dark: "oklch(0.150 0.006 70)" }
  surface: { light: "oklch(0.988 0.004 85)", dark: "oklch(0.225 0.008 70)" }
  raised: { light: "oklch(0.950 0.008 85)", dark: "oklch(0.265 0.009 70)" }
  line: { light: "oklch(0.895 0.010 85)", dark: "oklch(0.310 0.010 70)" }
  ink: { light: "oklch(0.235 0.012 70)", dark: "oklch(0.945 0.006 85)" }
  ink-2: { light: "oklch(0.440 0.014 70)", dark: "oklch(0.760 0.010 80)" }
  muted-foreground: { light: "oklch(0.520 0.014 70)", dark: "oklch(0.640 0.010 75)" }
  primary: { light: "oklch(0.520 0.150 258)", dark: "oklch(0.720 0.120 255)" }
  ok: { light: "oklch(0.470 0.120 155)", dark: "oklch(0.740 0.140 155)" }
  warn: { light: "oklch(0.500 0.115 70)", dark: "oklch(0.800 0.130 80)" }
  err: { light: "oklch(0.510 0.190 27)", dark: "oklch(0.700 0.170 25)" }
typography:
  sans: "Geist"
  mono: "Geist Mono"
  scale: { caption: 12px, meta: 13px, body: 14px, title: 15px, heading: 22px }
---

# Design System: Sazed

## 1. Overview

A calm work tool in the family of Linear, Vercel and Tailscale's admin console. The console is mostly scanned and operated (activity, homelab, automations, the board), so it favors clear hierarchy and compact, consistent rows. It speaks in plain sentences where a sentence says more than a number, and uses monospace for figures.

How it was chosen: a review of the old console, a sweep of how Linear, Vercel, Tailscale, Apple, Stripe and Raycast solve the same problems, then four directions on Home and Activity. Pryce picked D, the hybrid. The critique, reference board and mockups are in the side-session notes (`console-design-critique.md`) and the "Sazed console directions" artifact. Build new pages from those mockups; when you improve on one, say how.

**Key characteristics**
- Warm neutrals (hue 70-85): a paper light theme (off-white, not pure white) and a warm dark theme (dark brown-gray, not black), each with steps: `shell` < `bg` < `surface` < `raised`.
- The shell (rail, gaps) is darker and dimmer than the page, and the page sits on an inset panel, so content leads (Linear's 2026 refresh).
- One sans face (Geist) at five sizes; Geist Mono for figures, durations, costs and code.
- One blue accent (`primary`) for actions, links, focus and selection.
- State colors (`ok`, `warn`, `err`) only for state. Healthy is neutral unless the screen is about health.
- Flat. Panels separate by surface step and a 1px `line`, not shadow.

## 2. Colors

All tokens live in `src/styles/globals.css` as Tailwind colors, light on `:root` and dark on `.dark`.

| Token | Use |
|---|---|
| `shell` (`bg-sidebar`) | The rail and the gaps around the page panel, on desktop |
| `bg` | The page panel |
| `surface` | Panels, list groups, inputs, outline buttons, the view picker. shadcn's `accent` maps to it. |
| `raised` | Hover, selected segment, menu highlight, icon tiles, active nav (dark). shadcn's `muted` maps to it. |
| `line` | Borders and dividers (also shadcn's `--border`/`--input`) |
| `ink` | Primary text |
| `ink-2` | Secondary text: descriptions, inactive controls |
| `muted-foreground` | Tertiary text: labels, timestamps, counts. AA on `bg` and `surface` in both themes. |
| `primary` | The accent: buttons, links, focus |
| `ok` / `warn` / `err` | State only. `destructive` maps to `err`. As text on a tint of itself, the tint is at most 10%, or 15% on hover over `bg` or `surface` (`contrast.test.ts`) |

## 3. Typography

Geist everywhere. New UI uses only the five-step scale (`text-caption`, `text-meta`, `text-body`, `text-title`, `text-heading`). `cn()` in `src/lib/utils.ts` knows these names, so they survive class merging.

| Step | Size / line | Use |
|---|---|---|
| caption | 12 / 16 | Meta on rows, pills, counts |
| meta | 13 / 18 | Descriptions, section labels, nav, segmented control, time column |
| body | 14 / 20 | Row titles, body copy |
| title | 15 / 22 | The hub name in the title row, phone header titles |
| heading | 22 / 28 | Rare: Home's greeting |

Sentence case everywhere; no uppercase eyebrows. Figures in monospace or `tabular-nums`.

## 4. Layout and shell

The app has one hub shell, designed phone first. Six hubs (Home, Chat, Work, Agents, System, Library) and Apps make up the navigation, held in `navStore`. Deep links and the command palette open hubs, views and items through `navStore`. The shell lives in `src/components/shell/`; its sizes are tokens in `globals.css` (`--rail-w`, `--title-h`, `--phone-head-h`, `--view-strip-h`, `--panel-w`).

- Phones (below 640px, or a landscape phone; see Phone and desktop): a 54px header, the page, the view strip, the Capture button, the docked composer on Home and Chat, and a 56px hub bar. The hub bar holds five slots: Home, Chat, Board, Notes and More. Board opens the Board view and lights up for the whole Work hub; Notes opens Notes and lights up only there. More opens a sheet with Apps, Agents, System and Library and their views, then Settings and Search, and takes the name of the open hub that has no slot (Library counts only when Notes is not open).
- Phone header: the hub's name with Search at the end. Home shows the date and Search; Chat shows Chats with Fresh start, or Back and the conversation's title. Settings lives in the More sheet.
- Phone view strip (`ViewStrip`): on a hub with more than one view, its view tabs sit in a rounded strip just above the hub bar (44px tabs, the selected one on `raised`), scrolling sideways when they don't fit. It floats over the page's bottom edge, so pages pad their scroll end by `--view-strip-space`. It slides away (`translateY`) after 24px of scrolling down by hand, comes back after 24px up and always shows at the top; a view switch's scroll restore never hides it. It also hides while the on-screen keyboard is up (`data-keyboard="up"` on `<html>`, set by `useVisualViewportHeight`).
- Phone Capture button: a 56px round + floats bottom-right over the page, 16px above the view strip (or above the bar on a hub with one view). It opens Notes' capture box in a sheet with the keyboard already up, and the sheet closes once the capture is queued. It stays put when the strip slides away, and pages pad their scroll end by `--capture-space` (72px, and 0 while the keyboard is up) as well. It shows on every view. On Home it floats 16px above the docked composer, and in a conversation 16px above the Tasks button and the composer. It hides while a sheet, dialog, reader or the Journal editor is open and while the keyboard is up. A toast on a phone shows under the header, clear of the + and Send.
- Desktop (640px and wider, except a landscape phone): a 64px icon rail (every hub and Apps, icon above label, Notes under Apps after a divider, the gear at the bottom) and the page as an inset panel (8px gap, 12px radius, 1px `line`) on the shell. The panel opens with a 48px title row: hub name, view tabs, the view's primary action, Capture and Search. Home has no row, only Capture and the search field in the corner. Capture opens the same sheet as the phone's +. The Home entry, in the rail and the hub bar, shows how many things are waiting on you.
- The window bar only renders in the Tauri window (window controls and the drag region). The theme switch lives in Settings and the palette.
- Tap targets on phones are at least 44px. The `desk:` variant brings back desktop sizes.
- 4px spacing grid. Page gutter 16px on phones, 32px from `md`. `PageBody` is left-aligned with a 1024px max width.
- Radii: 6px controls, 8px rows and tiles, 10px panels, 12px the page panel.
- Shadow only for things that float (menus, sheets, dialogs): `shadow-floating`.

### Phone and desktop

A screen is designed for each frame, not only reflowed from one to the other.

- **Phones are for thumb reach.** The thumb rests bottom-right, then bottom-left. Frequent controls sit in the lower half: view switches, the hub bar, capture. The top holds the title and rare actions.
- **Phones show a summary first.** A page opens on what needs attention. The rest folds closed with a count, or opens in a sheet. A phone page should not need a long scroll to reach its main content.
- **Desktop is for density.** It shows more at once: side panels, inline detail from 1180px, and the view tabs in the title row.
- **Every page mockup is shown in both frames.** `/dev/mocks` has `?frame=phone` with `?size=se|std|max`, and the desktop frame. The phone shell follows `/dev/mocks/comfort/h` (2026-11-30), except its bar: the bar is Home, Chat, Board, Notes and More (plan p26-home-watch), and the mock still draws the older one.
- **A landscape phone is still a phone.** Its width passes 640px, but it is short and touch-driven, so it keeps the phone shell. The rule is one media query, `PHONE_QUERY` in `src/hooks/useIsMobile.ts`: `(max-width: 639px), (max-height: 500px) and (pointer: coarse) and (orientation: landscape)`. `useIsMobile` reads it, and `globals.css` repeats it as the Tailwind variants `phone:` and `desk:` (its exact complement). A fine pointer keeps short desktop windows and the Tauri window on the desktop shell. Phone-versus-desktop styling uses `phone:`/`desk:`; `sm:` and `md:` are for layout that follows width alone, such as grid columns and max widths.

### How a screen behaves

A screen is judged on whether it answers its question and lets Pryce act, on a phone, when things go wrong too.

- **One question, one main action.** Name both before drawing the screen. The first thing on it answers the question.
- **A failed load says what didn't load and offers "Try again"**, in plain words, with no raw error text. What was already on screen stays.
- **Empty, filtered to nothing and failed are three different messages.** "Nothing here" shows only after a load that worked.
- **Data that couldn't refresh says how old it is.** A stale "running" reads as true.
- **An action that can be undone runs at once and offers Undo. One that can't asks first**, names the thing in Pryce's words ("Restart Jellyfin?", never an ID) and puts the verb on the button. The question uses the shared `Dialog`, never `window.confirm`.
- **A decision shows what will happen, and to what, beside its buttons.** Pryce never has to leave the screen to understand what they are approving.
- **A tapped action shows that it is running, then its result, and ignores a second tap.** The result is the change on screen; a separate message is for a change that can't be seen, or to offer Undo.
- **Typed text survives** a failed send, a sheet closed by accident and a switch to another app.
- **Back closes the top sheet first**, then returns to the same place in the list.
- **Content that arrives late never moves a control that is already on screen.** Its space is held from the first paint.
- **One name per thing and per action**, the same on the button, the result and the filter.
- **Inputs use 16px text on phones**, in landscape too. iOS zooms the page into anything smaller.

The shared pieces don't all do this yet: there is no shared Undo message, Back passes by Settings and the Capture and More sheets, Capture drops its text when closed, and `Input` and `Textarea` shrink to 14px on a wide landscape phone. Fix those in the shared piece, on its card, and not inside one page.

## 5. Components

Shared components live in `src/components/system/` (import from `@/components/system`) and, for the shell's parts that pages use, `src/components/shell/`. shadcn primitives in `src/components/ui/` stay the base for buttons, menus, sheets and dialogs.

| Component | What it is |
|---|---|
| `Page`, `PageBody` | Page frame and its scrolling body; the shell's header or title row names the page |
| `ToolsRow` | The top of a view's content: its `ViewPicker` and, on phones, its primary action. On desktop the action moves into the title row |
| `ViewPicker` | A view's third-level choice (a filter, or Homelab's Map, List, Storage, Links): one 44px button reading "Show <choice>", which opens a bottom sheet of choices. Choices can carry a count and a hint; `compact` is the 28px form |
| `DetailPanel` | An item's detail: a bottom sheet on phones, a 400px right-hand panel on desktop, over a scrim until 1180px and inline beside the page from there. Its actions go in `footer` |
| Sheet detents | A phone sheet opens at the medium detent (64% of the visible height, leaving at least 72px above). Dragging the handle up 40px takes it to full height (10px below the safe area); dragging down 70px drops it back to medium, then closes it. The keyboard shrinks both |
| `Reader` | Long text (plans, journal entries). On phones a full-screen layer with a context line on top and a bottom toolbar holding a 44px Back button named for the view it returns to, plus the item's actions. On desktop it sits in the page with a back row, at a 68ch measure |
| `StatusPill` | Dot + short label for live, paused, connected |
| `Segmented` | A small inline switch inside a view, such as Usage's range; options can carry a count. 44px tall on phones. Hub views use the shell's tabs (the phone's view strip, the desktop title row); a view's filters use `ViewPicker` |
| `ListSection`, `ListRow` | A titled group of rows: leading icon, title, description (two lines at most), an unclamped detail line, right-aligned meta, a time column from `md`; rows can expand details under themselves. Opt-in: `value` (the row's main figure, above meta), `action` (a control that stays outside a clickable row's click target), `flush` (no leading column), `wrap` (the title wraps), `current` (marks a clickable row as the list's selected one with `aria-current`) |
| `SectionHead` | The head above a section: its name and a count |
| `ListMore` | The last row of a list that shows only its first few: "4 more" |
| `Fold` | A section that folds to its title and a count or total; `defaultOpen` starts it open, or `open` with `onOpenChange` controls it (Home remembers its folds per device) |
| `Facts` | Label and value pairs, one line each |
| `Note` | A short bordered note: neutral, `warn` (dashed) or `err`, with its first words in the tone's color |
| `Chip` | A short tappable fact above a list, such as "2 to check"; 32px tall with a 44px tap area on phones |
| `Badge` (ui) | `tag` is the quiet static label on a row, such as "New" |
| `EmptyState` | What a list says when empty: what would appear and how to get some |
| `Button` (ui) | `outline` for most actions, `default` (primary) for the one main action, `ghost` for low-weight actions |

Activity (`src/features/activity/`) is the reference page: `DayChart` (totals plus a 24-hour bar chart), runs grouped by trace with steps folded in (`runs.ts`), Everything / Needs you / Errors in a `ViewPicker`.

## 6. Do's and Don'ts

**Do**
- Start from the mockup, and say how and why when you improve on it.
- Use the components above before hand-rolling a header, row, tab set or empty state. `/dev/gallery` (dev server only) shows every component in `src/components/ui/` and `src/components/system/`; the shell's parts are not in it yet.
- Build a new page's mockup in `src/dev/mocks/` on these components, so the approved mockup becomes the page.
- Translate internals: model IDs to names ("Sonnet 5.5"), cron to sentences, outcomes to words ("Failed at the second opinion step").
- Group repeated events (one row per run, steps inside), put what needs Pryce first, summarize before detail.

**Don't**
- Don't use pure black, or tint `bg` with the accent.
- Don't add font sizes outside the scale, or uppercase tracked labels.
- Don't put decorative dots or colored stripes on rows; a dot means state.
- Don't build walls of equal tiles or icon grids (the self-hosted start-page look); one summary line or a row of chips, then lists. The one exception is Apps: it is a launcher, so its apps are an icon grid.
- Don't render chat messages as bubbles with container chrome.

## 7. The Display

`/display` (`src/features/display/`) is read from a metre away and stays on all day on an OLED, so it bends two rules on purpose.
- A distance scale instead of the five steps: 14 (labels), 18 (rows, date, older turns), 20 for answers, 22 for the newest answer sideways and far-tier lines, plus the clock sized to its box. The 14 step is `text-body`; 18, 20 and 22 are the Display-only tokens `text-d-row`, `text-d-answer` and `text-d-far` in `globals.css`. The screen shows less the farther you are: a dim clock when nobody is near, a big clock and three lines from across the room, and the full layout once touched.
- A night face: from 22:00 to 07:00 on touch screens, only the clock and the first thing tomorrow, on the dark palette dimmed to `shell` (`bg-sidebar`) whatever the console's theme, so a light theme never lights the room. Everything drifts a few pixels each minute, and in landscape the clock and conversation swap sides every hour.

The near face is the hybrid (picked 2026-12-03): sideways, the clock, date, a status line and the talk control on the left and the conversation on the right; upright, the same stacked. The conversation keeps the last few turns, older ones dimmed and fading at the top. A glow around the screen edge in `primary` shows listening, thinking and speaking, and is off at rest. Today's cards are one swipe or tap away. The first, Today, shows the same three priorities as Home, with anything down or waiting above them and the next dated thing below. Sideways, nothing sits within 40px of the short edges.

Everything else holds: D's colours on `bg` (never pure black), Geist, sentence case, `warn`/`err` only for state, rows like `ListRow`.

## 8. Migration

Colors and the shell moved app-wide; pages move to the components one at a time and keep their own markup on the new colors until then. Done: Activity, Automations, Integrations. Next: Home (D's mockup: date and greeting, one sentence on how things are, status chips, Next up, apps as a short list, an ask bar that also jumps to pages), then Homelab List, Knowledge. New pages (Board, Atlas, notes) start on this system.
