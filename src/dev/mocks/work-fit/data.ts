export type StepStatus = "done" | "in_flight" | "next" | "planned";
export type ProjectState = "running" | "needs_you" | "next" | "paused" | "quiet";
export type Stage = "inbox" | "next" | "doing" | "needs_me" | "done";

export interface Step {
  title: string;
  status: StepStatus;
}

export interface Project {
  slug: string;
  title: string;
  state: ProjectState;
  steps: Step[];
  current: number | null;
  quietDays: number;
  update: string;
  plans: string[];
}

export interface WorkCard {
  id: string;
  title: string;
  project: string;
  stage: Stage;
  ready: boolean;
  next: string;
  age: string;
  doneToday?: boolean;
}

function ladder(titles: string[], current: number | null, finished = 0): Step[] {
  return titles.map((title, i) => ({
    title,
    status:
      current === null ? (i < finished ? "done" : "planned") : i < current ? "done" : i === current ? "in_flight" : i === current + 1 ? "next" : "planned",
  }));
}

interface ProjectSeed {
  slug: string;
  title: string;
  state: ProjectState;
  steps: string[];
  current: number | null;
  finished?: number;
  quietDays: number;
  update: string;
  plans: string[];
  counts: Partial<Record<Stage, number>>;
  notReady?: number;
  titles: string[];
}

const SEEDS: ProjectSeed[] = [
  {
    slug: "the-board",
    title: "The board",
    state: "running",
    steps: [
      "Cards and stages in Sazed",
      "Projects with steps",
      "Board command for agents",
      "Plans as versioned documents",
      "Plan approval and start",
      "Dispatch records on the board",
      "Board page with stage columns",
      "Ready work and the attention queue",
      "Life management",
    ],
    current: 6,
    quietDays: 0,
    update:
      "The stage columns shipped on desktop and the phone stage bar is in review. Next is folding not-ready cards so Next shows only work an agent can pick up.",
    plans: ["p26 Work hub, v4", "Board stages, v2", "Ready work, draft"],
    counts: { done: 10, doing: 1, next: 15, inbox: 3 },
    notReady: 3,
    titles: [
      "Stage bar opens on Needs me, else Inbox, else Next, and holds a hand-picked stage for the session",
      "Next shows ready cards only; a fold holds the rest, drawn quieter with their own reason",
      "Done loads the last 14 days, and one link loads older done and dismissed cards",
      "An empty stage folds to a strip on desktop so Next gets the width",
      "Board polls every 15 s while visible and reloads when the page shows again",
      "Card sheet shows the plan state and the job behind Start instead of a one-click Approve",
      "Home counts held actions twice: approvals_pending includes them, and the row points at Chat",
      "Priority row in the sheet moves items: Top, Up, Down, Remove, Make next",
      "Type picker and add form on the board, with the new card landing in Inbox",
      "Project titles resolve through one hook so Also affects shows names, not slugs",
      "Next column caps at 10 by rank, then Show all, and the stage count reads the ready count",
      "Board page scrolls each column on its own so the header and stage counts stay put",
      "Ranking drifts after a merge: re-rank Next from Sazed's suggestion instead of the stale order",
      "Not-ready reason reads Waiting on step N when the card's step has not started",
      "A card moved by an agent while its sheet is open keeps the sheet on that card",
      "Inbox triage keyboard: j and k move, p prioritizes, d dismisses with the original named",
      "Done column groups by day with a count, so a busy day reads as one line",
      "Stage counts disagree with the columns for a moment after an action: count from the same answer",
      "Older done list keeps its scroll when the 15 s poll lands",
      "Phone stage bar reads 15 px figures off the scale; move them to the title step",
      "A dismissed duplicate names the original in the card's history line",
      "Show the agent that holds a Doing card, and when it was last heard from",
      "Card age reads from the last stage change, not from filing",
      "Board command sends the ready flag so the console stops guessing from the step",
      "Card sheet's Why section collapses past six lines with Read more",
      "Filing a card from chat asks for its step when the project has more than one open",
      "Board empty state names the scout and chat as the places new cards come from",
      "Needs me shows the PR's check state before Merge so a red check is visible from the board",
      "Approve plan from the board refreshes the card's plan version instead of showing v1",
    ],
  },
  {
    slug: "agent-stack",
    title: "Agent stack",
    state: "running",
    steps: [
      "Worker on its own container",
      "Research and review jobs",
      "Change jobs that end in a PR",
      "Agent profiles in one table",
      "MCP grants per profile",
      "Dispatch plans and Plan Live",
      "One choke point for held actions",
      "Earned autonomy levels",
      "Session reports from Claude Code",
      "Self-review of merged work",
      "Profile tuning from outcomes",
      "Cost caps per run",
      "Retire the old bridge",
    ],
    current: 6,
    quietDays: 0,
    update: "The choke point holds merges and restarts and shows them on Home. Autonomy levels are drafted and wait on the held-action log being complete.",
    plans: ["Choke point, v3", "Autonomy levels, draft"],
    counts: { done: 5, doing: 4, next: 17, inbox: 3 },
    notReady: 5,
    titles: [
      "Held merges show the PR title and its checks, so Approve is a decision and not a lookup",
      "Choke point logs every hold with who asked and why, readable from the activity stream",
      "A restart held for approval times out after an hour and says so in the record",
      "Dispatch job's sheet shows everything Approve would run, with the plan as JSON behind a disclosure",
      "Plan Live drops rows whose timestamp is a minute older than the job, so reruns stop mixing",
      "Worker reports a stuck tool call after five minutes with no output",
      "Profile edit refuses a capability change on a job profile with a plain message",
      "Session hooks send the branch and card so a live session titles itself",
      "Second opinion job attaches the diff it reviewed, not only the summary",
      "Research job saves to the knowledge base only when asked",
      "Change job opens the PR ready for review instead of as a draft",
      "Autonomy level is read at one place, the choke point, and nowhere else",
      "Held actions list shows the oldest first with its age",
      "MCP grant rows accept * or a comma-separated tool list and validate both",
      "Steer on a running job appends to the agent's context instead of restarting it",
      "Job timeline collapses tool calls under the prose step that made them",
      "Dispatch run's landed count waits for every task to land or be cleaned",
      "Worker container restarts lose the queue position: persist it in Sazed",
      "Cost per run shows on the Runs row once the job finishes",
      "A run with no PR after its change step reads Failed at the PR step, not Succeeded",
      "Old ask_sazed bridge answers with a pointer to the gateway endpoint",
      "Approve on the phone needs a second tap for anything that merges",
      "Agent steps sheet throttles session fetches to one per id per 10 s",
      "Run timeouts per profile, with the profile's value shown on the run",
      "Denied held action tells the agent why, in one sentence it can act on",
      "Profiles list shows effort as a dash when unset instead of the default",
      "Review job flags a PR that touches CI config for a human look",
      "Merged-work self-review files a card when it finds a regression",
      "Dispatch task cards link their profile name to the Profiles view",
      "Worker logs drop the prompt body past 4 KB",
      "Choke point covers homelab restarts from chat as well as from jobs",
      "Agent stack map shows which pieces have earned which level",
    ],
  },
  {
    slug: "chat-engine",
    title: "Chat engine",
    state: "needs_you",
    steps: [
      "Streaming replies",
      "Tool calls in the loop",
      "Memory facts",
      "Sessions to conversations",
      "Stretches of one conversation",
      "Edit and resend",
      "Confirm cards for sensitive tools",
      "Widgets in replies",
      "Prompt caching",
      "Model routing",
      "Context trimming by stretch",
      "Eval set for regressions",
    ],
    current: 10,
    quietDays: 1,
    update: "Context trimming by stretch is built and its PR is ready to merge. The eval set comes after, once a week of trimmed turns is logged.",
    plans: ["Stretch trimming, v2"],
    counts: { done: 3, doing: 2, needs_me: 1, next: 8, inbox: 2 },
    notReady: 2,
    titles: [
      "Trim context by stretch: keep the open stretch whole and summarize the ones before it",
      "Edit that fails shows the server's detail and reloads the stretch's rows",
      "A reply that names another stretch rebinds the store and keeps the old rows as earlier",
      "Confirm card answered in the rail stays answered in the thread",
      "Tool results over 8 KB are stored and referenced instead of inlined",
      "Model routing sends short lookups to the small model and logs the choice",
      "Prompt cache hit rate shows in Usage per day",
      "Fresh start clears the draft as well as the rows",
      "Earlier divider counts rows correctly after an edit truncates",
      "Widget fallback names the first failing field and how many failed",
      "Streaming indicator stops when the stream drops without an error event",
      "Eval set: twenty saved turns with expected tool calls, run before each deploy",
      "Memory facts dedupe on write instead of on read",
      "Composer keeps the draft per conversation across reloads",
      "Retry after a 529 waits with backoff and says so in the thread",
      "Markdown tables in replies scroll sideways on phones",
      "Stretch summary cites which turns it covers",
      "Long tool call names wrap in the tool card instead of truncating",
    ],
  },
  {
    slug: "vault",
    title: "Vault",
    state: "running",
    steps: ["Hosted vault behind the gateway", "Capture queue with images", "Filing by topic", "Lists as notes", "Merge and unmerge"],
    current: 2,
    quietDays: 0,
    update: "Filing by topic runs on every capture and the Move dialog is live. Topic suggestions still miss new topics, which is the open card.",
    plans: ["Notes filing, v2"],
    counts: { done: 3, doing: 2, next: 9, inbox: 3 },
    notReady: 2,
    titles: [
      "Filing suggests a new topic when no existing one scores above the threshold",
      "Move dialog lists topics by recent use, then alphabetically",
      "A capture whose image is gone is flagged instead of sent",
      "Image text from filing shows in a fold under the note with Add to the note",
      "Pinned block reloads with the wall and keeps the old list on a failed load",
      "Filed line on fresh cards reads the topic and the time it was filed",
      "Merge sheet orders notes by date by default and lets them be dragged",
      "Unmerge within 10 seconds restores the originals from the archive",
      "Search hits highlight inside the note sheet as well as on the row",
      "List notes parse - [ ] and - [x] lines and ignore code blocks",
      "Topic chips scroll sideways and fall back to All when a topic disappears",
      "Agents' notes open read-only with a line saying who wrote them",
      "Capture queue retries on online and on focus, not on a timer",
      "Notes wall caps at the newest 100 and says so at the end",
    ],
  },
  {
    slug: "homelab-move",
    title: "Homelab move",
    state: "running",
    steps: ["Inventory every container", "Move the database host", "Move the media host", "Retire the old box"],
    current: 1,
    quietDays: 2,
    update: "Inventory is done and the database host is half moved. Backups run on the new host; the old one still serves reads.",
    plans: ["Homelab move, v1"],
    counts: { done: 2, doing: 1, next: 6, inbox: 2 },
    notReady: 3,
    titles: [
      "Move the shared Postgres to the new host with one database per service, then cut reads over",
      "Backups on the new host run nightly and report to the activity stream",
      "Homelab map reads positions from the gateway, not from code, after the move",
      "Storage card shows the new pool's free space by the Proxmox figure, not df",
      "Container lifecycle history survives the move",
      "Old host serves reads only, with writes refused and logged",
      "Service sheet confirm names every service sharing the container",
      "Media host move waits on the disk order",
      "Retire the old box: wipe, label and list what left it",
      "Map traffic lines rebind after container ids change",
      "Uptime checks point at the new addresses through the registry",
    ],
  },
  {
    slug: "sazed-chat",
    title: "Sazed chat",
    state: "next",
    steps: [
      "Conversation list",
      "Main conversation",
      "Tasks rail beside the thread",
      "Voice in chat",
      "Attachments",
      "Search across conversations",
      "Share a stretch",
      "Pinned answers",
      "Chat on the Display",
      "Offline drafts",
    ],
    current: 2,
    quietDays: 3,
    update: "The conversation list and main conversation are done. The Tasks rail is planned and its first two cards are ready to start.",
    plans: ["Tasks rail, v1"],
    counts: { done: 3, next: 12, inbox: 2 },
    notReady: 3,
    titles: [
      "Tasks rail beside the conversation from 1200 px, and a button over the composer below that",
      "Rail groups Needs you, Running and Failed from the same command Home polls",
      "Confirm card the thread ends on shows at the top of Needs you",
      "Rail row opens the job sheet or the card sheet, never a new page",
      "Voice in chat reuses the Display's VAD and Whisper path",
      "Attachments upload through the vault and show as thumbnails in the thread",
      "Search across conversations ranks by stretch, not by message",
      "Share a stretch as a read-only link that expires",
      "Pinned answers show above the thread with their date",
      "Offline draft survives a reload and sends when the console is back",
      "Rail hides while a conversation loads and on the list view",
      "Failed group lists failures among the newest finished jobs, five at most",
      "Conversation list shows the stretch count and the last line",
      "Chat on the Display shares the same stretch binding",
    ],
  },
  {
    slug: "finance",
    title: "Finance",
    state: "next",
    steps: ["Overview from the gateway", "Money in and out by month", "Bills with reminders"],
    current: 1,
    quietDays: 6,
    update: "The overview and accounts are live. Month line is the current step and its first card is ready.",
    plans: ["Finance month line, v1"],
    counts: { done: 2, next: 5, inbox: 1 },
    notReady: 1,
    titles: [
      "Month line shows money in and out with a thin bar of out as a share of in",
      "Type money in opens a sheet with amount, label, received on and a note",
      "Amounts start hidden and hide again when the console goes to the background",
      "Bill reminders go out through Pushover two days before the due date",
      "Next-due chip hides when there are no dues",
      "Account sheet refetches when a correction saves",
      "Due section shows 14 days on phones and 30 on desktop",
    ],
  },
  {
    slug: "knowledge-base",
    title: "Knowledge base",
    state: "next",
    steps: ["Ingest uploads, text and URLs", "Hybrid search tuning", "Sources with summaries"],
    current: 1,
    quietDays: 8,
    update: "Ingest is done for uploads, text and URLs. Search tuning is next, starting with a saved query set.",
    plans: ["KB search tuning, draft"],
    counts: { done: 2, next: 6, inbox: 1 },
    notReady: 2,
    titles: [
      "Saved query set of thirty real questions with the sources each should return",
      "Hybrid search weights keyword hits higher for short queries",
      "Source sheet shows the summary, the stored text and delete with confirm",
      "URL ingest follows one redirect and records the final address",
      "Search panel shows why a result matched: keyword, vector or both",
      "Chunk size test: 400 against 800 tokens on the saved set",
      "Memory section groups facts by type with add and delete",
      "Uploads over 20 MB are refused with the limit named",
    ],
  },
  {
    slug: "display",
    title: "Display",
    state: "paused",
    steps: ["Clock and status line", "Voice turns", "Today's cards", "Distance tiers", "Night face", "Camera presence"],
    current: 3,
    quietDays: 12,
    update: "Paused after distance tiers shipped. Camera presence waits on a decision about keeping video local.",
    plans: ["Display presence, draft"],
    counts: { next: 4, inbox: 1 },
    notReady: 4,
    titles: [
      "Far tier shows the clock and the top three Next up lines from across the room",
      "Night face lifts only for a real turn or a tap",
      "Camera presence calls seen without keeping frames",
      "Edge glow off at rest and on for listening, thinking and speaking",
      "Screen context sends the visible card's rows with each voice turn",
      "Row hold for 600 ms opens the mic for one turn about that row",
    ],
  },
  {
    slug: "phone-shortcuts",
    title: "Phone shortcuts",
    state: "quiet",
    steps: ["Capture from the share sheet", "Ask Sazed from the action button", "Widgets"],
    current: null,
    finished: 1,
    quietDays: 34,
    update: "Two shortcuts are drafted. Nothing has shipped since the share sheet capture.",
    plans: [],
    counts: { next: 3, inbox: 1 },
    notReady: 3,
    titles: [
      "Action button shortcut opens Chat with the mic on",
      "Share sheet capture keeps the page title as the first line",
      "Lock screen widget shows what is waiting on Pryce",
      "Shortcut to log a contribution to the journal",
    ],
  },
  {
    slug: "desktop-app",
    title: "Desktop app",
    state: "quiet",
    steps: ["Tauri shell", "Window bar and drag area", "Signing", "Auto update"],
    current: null,
    finished: 2,
    quietDays: 41,
    update: "The shell builds and the window bar works. Signing is not started.",
    plans: [],
    counts: { next: 3 },
    notReady: 3,
    titles: [
      "Sign the Windows build and keep the key off the repo",
      "Auto update from the release feed",
      "Tray icon shows the waiting count",
    ],
  },
  {
    slug: "journal",
    title: "Journal",
    state: "quiet",
    steps: ["Entries with categories", "Editor with autosave", "Personal category"],
    current: null,
    finished: 2,
    quietDays: 27,
    update: "Career entries and the editor are done. The personal category waits on a switcher.",
    plans: [],
    counts: { next: 2 },
    notReady: 1,
    titles: ["Category switcher so the personal category can show", "Weekly summary of contributions, drafted by Sazed"],
  },
  {
    slug: "finance-import",
    title: "Finance import",
    state: "paused",
    steps: ["Parse statements", "Categories", "Reconcile with the overview"],
    current: 1,
    quietDays: 58,
    update: "Statements parse. Categories are not decided.",
    plans: [],
    counts: { next: 2 },
    notReady: 2,
    titles: ["Pick a category set: the bank's, or a short own list", "Reconcile imported months with typed snapshots"],
  },
  {
    slug: "photo-archive",
    title: "Photo archive",
    state: "quiet",
    steps: ["Folder plan", "Dedupe", "Face-free search"],
    current: null,
    finished: 0,
    quietDays: 96,
    update: "Only the folder plan exists.",
    plans: [],
    counts: { next: 1 },
    notReady: 1,
    titles: ["Write the folder plan down and pick the storage pool"],
  },
  {
    slug: "reading-list",
    title: "Reading list",
    state: "quiet",
    steps: ["Save from anywhere", "Weekly digest"],
    current: null,
    finished: 1,
    quietDays: 22,
    update: "Saving works through capture. The digest is an idea.",
    plans: [],
    counts: { next: 1 },
    notReady: 0,
    titles: ["Weekly digest of saved links with one line each"],
  },
  {
    slug: "travel",
    title: "Travel planning",
    state: "paused",
    steps: ["Trips as projects", "Packing lists", "Calendar holds"],
    current: 0,
    quietDays: 45,
    update: "Paused until the next trip is booked.",
    plans: [],
    counts: { next: 1 },
    notReady: 1,
    titles: ["Packing list template as a list note"],
  },
  {
    slug: "health-log",
    title: "Health log",
    state: "quiet",
    steps: ["Daily check-in", "Trends"],
    current: null,
    finished: 0,
    quietDays: 70,
    update: "Nothing built yet.",
    plans: [],
    counts: { next: 1 },
    notReady: 1,
    titles: ["Daily check-in as three taps from the phone"],
  },
];

const AGES = ["2h", "5h", "1d", "1d", "2d", "3d", "4d", "6d", "1w", "2w"];
const DOING_WORDS = ["Draft PR", "Review asked for changes", "Draft PR", "Building"];

function buildCards(): WorkCard[] {
  const cards: WorkCard[] = [];
  for (const seed of SEEDS) {
    let t = 0;
    const take = () => {
      const title = seed.titles[t % seed.titles.length];
      const lap = Math.floor(t / seed.titles.length);
      t += 1;
      return lap ? `${title}, follow-up ${lap}` : title;
    };
    const order: Stage[] = ["needs_me", "doing", "next", "inbox", "done"];
    for (const stage of order) {
      const n = seed.counts[stage] ?? 0;
      for (let i = 0; i < n; i += 1) {
        const k = cards.length;
        const ready = stage !== "next" || i < n - (seed.notReady ?? 0);
        const stepNo = (seed.current ?? 0) + 2;
        const next =
          stage === "needs_me"
            ? "Ready to merge"
            : stage === "doing"
              ? DOING_WORDS[(k + i) % DOING_WORDS.length]
              : stage === "next"
                ? ready
                  ? i % 3 === 0
                    ? "Plan to approve"
                    : "Ready to start"
                  : `Waits on step ${stepNo}`
                : stage === "inbox"
                  ? "Triage"
                  : "Merged";
        cards.push({
          id: `${seed.slug}-${stage}-${i}`,
          title: take(),
          project: seed.slug,
          stage,
          ready,
          next,
          age: AGES[(k * 7 + i) % AGES.length],
        });
      }
    }
  }
  return cards;
}

export const PROJECTS: Project[] = SEEDS.map((s) => ({
  slug: s.slug,
  title: s.title,
  state: s.state,
  steps: ladder(s.steps, s.current, s.finished),
  current: s.current,
  quietDays: s.quietDays,
  update: s.update,
  plans: s.plans,
}));

const SEEDED = buildCards();

export const CARDS: WorkCard[] = SEEDED.map((c, i) =>
  c.stage === "done" ? { ...c, age: i % 7 < 1 ? "today" : c.age, doneToday: i % 7 < 1 } : c
);

export const projectBySlug = (slug: string) => PROJECTS.find((p) => p.slug === slug)!;
export const projectTitle = (slug: string) => projectBySlug(slug).title;
export const cardsOf = (slug: string) => CARDS.filter((c) => c.project === slug);
export const cardsIn = (stage: Stage) => CARDS.filter((c) => c.stage === stage);

export function stageCounts(): Record<Stage, number> {
  const counts: Record<Stage, number> = { inbox: 0, next: 0, doing: 0, needs_me: 0, done: 0 };
  for (const c of CARDS) counts[c.stage] += 1;
  return counts;
}

export function progress(p: Project) {
  const done = p.steps.filter((s) => s.status === "done").length;
  return { done, total: p.steps.length };
}

export function cardProgress(slug: string) {
  const mine = cardsOf(slug).filter((c) => c.stage !== "inbox");
  return { done: mine.filter((c) => c.stage === "done").length, total: mine.length };
}

export const isActive = (p: Project) => p.state === "running" || p.state === "needs_you" || p.state === "next";

const STATE_ORDER: Record<ProjectState, number> = { needs_you: 0, running: 1, next: 2, paused: 3, quiet: 4 };

export const ACTIVE = PROJECTS.filter(isActive).sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]);
export const QUIET = PROJECTS.filter((p) => !isActive(p));

export function countsLine() {
  const inFlight = PROJECTS.filter((p) => cardsOf(p.slug).some((c) => c.stage === "doing")).length;
  const needs = cardsIn("needs_me").length;
  return `${PROJECTS.length} projects · ${inFlight} in flight · ${needs} needs you`;
}

export const OPEN_DEFAULT = "the-board";
