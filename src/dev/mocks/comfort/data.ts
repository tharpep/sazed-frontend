// Made-up content for the comfort mock. Nothing here comes from the API.

export const NEEDS_YOU = [
  {
    id: "n1",
    title: "Approve the vault export change",
    description: "Sazed opened a pull request on api-gateway and waits for your go before it merges.",
    meta: "12m",
    action: "Review",
  },
  {
    id: "n2",
    title: "Which repo gets the notes sorting slice?",
    description: "The dispatch builder asks: sazed-frontend or a new notes-app repo.",
    meta: "40m",
    action: "Answer",
  },
];

export const RUNNING = [
  {
    id: "r1",
    title: "Research: exit node options for the tailnet",
    description: "Comparing three providers, step 4 of 7",
    meta: "6m",
    progress: 0.55,
  },
  {
    id: "r2",
    title: "Dispatch: notes sorting, slice 3",
    description: "Sonnet is writing the topic picker tests",
    meta: "14m",
    progress: 0.4,
  },
  {
    id: "r3",
    title: "Claude Code on sazed-frontend",
    description: "Building the comfort mockups",
    meta: "22m",
    progress: 0.7,
  },
];

export const PROJECTS = [
  { id: "p1", title: "Notes app", step: "Sorting", done: 2, total: 5 },
  { id: "p2", title: "Command center", step: "Card actions", done: 3, total: 6 },
  { id: "p3", title: "Homelab migration", step: "Move the database", done: 1, total: 4 },
  { id: "p4", title: "Finance app", step: "Waiting on the gate", done: 0, total: 5 },
];

export const ACTIVITY = [
  { id: "a1", title: "Morning brief sent to your phone", meta: "07:02" },
  { id: "a2", title: "Scout filed two backlog ideas", meta: "06:40" },
  { id: "a3", title: "Homelab check: all services up", meta: "06:30" },
  { id: "a4", title: "Journal entry saved from chat", meta: "Yesterday" },
  { id: "a5", title: "Knowledge base took in one article", meta: "Yesterday" },
  { id: "a6", title: "Automation 'Weekly review' ran", meta: "Yesterday" },
];

export const SHIPPED = [
  { id: "s1", title: "Notes: pinned lists", meta: "sazed-frontend #412" },
  { id: "s2", title: "Gateway: vault search ranks titles first", meta: "api-gateway #198" },
  { id: "s3", title: "Board: stage bar counts", meta: "sazed-frontend #409" },
];

export const SUMMARY_LINE = "Two things need you and three jobs are running. The homelab is fine.";

// Rows for every view other than Home, so each hub has something to scroll.
const VIEW_ROWS: Record<string, [string, string][]> = {
  "chat.list": [
    ["Plan the notes sorting slice", "Yesterday"],
    ["Why did the backup job fail?", "Mon"],
    ["Draft the weekly review", "Sun"],
    ["Tailscale exit node questions", "Sat"],
  ],
  "work.projects": [
    ["Notes app", "Step 2 of 5: Sorting"],
    ["Command center", "Step 3 of 6: Card actions"],
    ["Homelab migration", "Step 1 of 4: Move the database"],
    ["Finance app", "Waiting on the gate"],
  ],
  "work.board": [
    ["Fold Home sections by urgency", "Next"],
    ["Pin a view to the phone bar", "Inbox"],
    ["Warm dark theme", "Inbox"],
    ["Bottom view strip", "Doing"],
  ],
  "work.plans": [
    ["Console comfort pass", "v3, edited today"],
    ["Notes app", "v7, edited Mon"],
    ["Agent stack baseline", "v2, edited last week"],
  ],
  "agents.runs": [
    ["Research: exit node options", "Running, 6m"],
    ["Dispatch: notes sorting, slice 3", "Running, 14m"],
    ["Second opinion: comfort plan", "Done, yesterday"],
  ],
  "agents.automations": [
    ["Morning brief", "Every day at 7:00"],
    ["Weekly review", "Sundays at 18:00"],
    ["Backlog scout", "Every 6 hours"],
  ],
  "agents.profiles": [
    ["builder", "Sonnet, medium effort"],
    ["planner", "Opus, high effort"],
    ["verifier", "Haiku, max effort"],
  ],
  "agents.mcp": [
    ["sazed", "http, agent-safe"],
    ["context7", "http"],
    ["playwright", "stdio"],
  ],
  "system.homelab": [
    ["Sazed", "Up"],
    ["Gateway", "Up"],
    ["Notes service", "Up"],
    ["Media apps", "Up"],
  ],
  "system.activity": [
    ["Morning brief sent", "07:02"],
    ["Scout filed two ideas", "06:40"],
    ["Homelab check", "06:30"],
  ],
  "system.usage": [
    ["Opus", "This month"],
    ["Sonnet", "This month"],
    ["Haiku", "This month"],
  ],
  "system.integrations": [
    ["Google", "Connected"],
    ["GitHub", "Connected"],
    ["Pushover", "Connected"],
  ],
  "library.notes": [
    ["Groceries", "List, 3 of 8 done"],
    ["Idea: summary-first Home", "Today"],
    ["Router settings to try", "Yesterday"],
    ["Books to read", "List, 1 of 6 done"],
  ],
  "library.knowledge": [
    ["How Tailscale serve works", "Article"],
    ["Proxmox backup notes", "Upload"],
    ["OKLCH colour primer", "Article"],
  ],
  "library.journal": [
    ["Shipped pinned lists", "Today"],
    ["Fixed the dispatch reaper", "Mon"],
    ["Planning call with the team", "Fri"],
  ],
  "apps.finance": [
    ["Net worth", "Hidden"],
    ["Rent", "Due in 4 days"],
    ["Phone bill", "Due in 9 days"],
  ],
  "apps.apps": [
    ["Media", "Home only"],
    ["Photos", "Tailnet"],
    ["Router", "Home only"],
  ],
};

export function viewRows(hub: string, view: string): [string, string][] {
  const rows = VIEW_ROWS[`${hub}.${view}`] ?? [["Sample item", "Now"]];
  // Repeated to 24 rows, so even the Max phone scrolls and shows the strip hiding.
  return Array.from({ length: 24 }, (_, i) => rows[i % rows.length]);
}
