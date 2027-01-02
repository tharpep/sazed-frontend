import type React from "react";
// Always the namespace import: `import { z } from "zod"` bundles every locale, about 4x the size.
import * as z from "zod";

import type { CalendarEvent, EmailMessage, Task, UpcomingPayment } from "../api/display";
import type { CardPr, NeedsYouItem, NeedsYouView, PullRequestView } from "../api/command";
import type { DispatchCardTask, DispatchRunView } from "../api/dispatch";
import type { ResolvedMap } from "../api/plans";
import type { Project, ProjectTier } from "../api/projects";
import { countsLine, viewMap } from "../features/plans/map/model";
import { CalendarWidget } from "./CalendarWidget";
import { ConfirmCard } from "./ConfirmCard";
import { ContainerWidget } from "./ContainerWidget";
import { DispatchRunWidget } from "./DispatchRunWidget";
import { EmailBadge } from "./EmailBadge";
import { FinanceWidget } from "./FinanceWidget";
import { HomelabWidget } from "./HomelabWidget";
import { InfoCard } from "./InfoCard";
import { JobWidget } from "./JobWidget";
import { JobsWidget } from "./JobsWidget";
import { NeedsYouWidget } from "./NeedsYouWidget";
import { PlanMapWidget } from "./PlanMapWidget";
import { PullRequestWidget } from "./PullRequestWidget";
import { ProjectsCard } from "./ProjectsWidget";
import { ProjectWidget } from "./ProjectWidget";
import { projectFromBrief } from "./projectBrief";
import { StorageWidget } from "./StorageWidget";
import { TaskWidget } from "./TaskWidget";
import { toStrictJsonSchema } from "./strictSchema";

const calendarEvent = z.object({
  id: z.string(),
  title: z.string(),
  start: z.string().describe("ISO 8601 start time"),
  end: z.string().describe("ISO 8601 end time"),
  all_day: z.boolean(),
  location: z.string().nullish(),
});

const task = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  due: z.string().nullish().describe("ISO date"),
  notes: z.string().nullish(),
  list_name: z.string(),
});

const emailMessage = z.object({
  id: z.string(),
  subject: z.string(),
  sender: z.string(),
  snippet: z.string(),
  date: z.string(),
});

const upcomingPayment = z.object({
  name: z.string(),
  amount: z.number(),
  frequency: z.string(),
  due_date: z.string().describe("YYYY-MM-DD"),
  category: z.string(),
});

const homelabService = z.object({
  id: z.string(),
  name: z.string(),
  up: z.boolean().nullish(),
  in_maintenance: z.boolean().nullish(),
  group: z.string().nullish().describe("sazed, apps or infra"),
  container: z.int().nullish().describe("The Proxmox container it runs in"),
  lifecycle: z.string().nullish().describe("active or planned"),
  detail: z.string().nullish().describe("The last check's result, such as HTTP 502"),
  since: z.string().nullish().describe("ISO time the service entered its current state"),
  muted: z.boolean().nullish(),
  open_url: z.string().nullish().describe("The service in the console, https, as ?open=service:<id>"),
});

const storagePool = z.object({
  name: z.string(),
  total_bytes: z.number(),
  free_bytes: z.number(),
  used_bytes: z.number().nullish(),
  type: z.string().nullish(),
});

const sizedCount = z.object({ count: z.int(), bytes: z.number().nullish() });

const storageContainer = z.object({
  vmid: z.int(),
  name: z.string(),
  status: z.string(),
  used_bytes: z.number().nullish(),
  total_bytes: z.number().nullish(),
});

const lifecycleEvent = z.object({
  type: z.string(),
  status: z.string().nullish(),
  start_time: z.number().nullish().describe("Unix seconds"),
});

const containerConfig = z.object({
  cores: z.number().nullish(),
  memory_mb: z.number().nullish(),
  swap_mb: z.number().nullish(),
  onboot: z.boolean().nullish(),
  unprivileged: z.boolean().nullish(),
});

const jobRow = z.object({
  job_id: z.string(),
  status: z.string(),
  title: z.string().nullish(),
  kind: z.string().nullish().describe("research, second_opinion or code"),
  created_at: z.string().nullish().describe("ISO time"),
  open_url: z.string().nullish().describe("The job's sheet in the console, ?open=job:<job_id>"),
});

const tone = z.enum(["normal", "ok", "attention", "problem"]);

const infoStat = z.object({
  label: z.string(),
  value: z.string(),
  tone: tone.nullish(),
  value_num: z.number().nullish().describe("The value as a number; with max, the card draws a bar"),
  max: z.number().positive().nullish().describe("The bar's full scale; with value_num, the card draws a bar"),
});

const boardBar = z.object({
  done: z.number(),
  in_flight: z.number(),
  needs_me: z.number(),
  next: z.number(),
});

const boardProgress = z.object({
  done: z.number(),
  in_flight: z.number(),
  needs_me: z.number(),
  next: z.number(),
  total: z.number(),
});

const workstreamStatus = z.enum(["done", "dropped", "needs_me", "in_flight", "blocked", "next", "planned"]);

const tierWord = z.string().nullable() as z.ZodType<ProjectTier>;

const projectCard = z.object({
  result: z
    .object({
      changed: z.string().nullable(),
      checks: z.array(z.string()),
      before: z.string().nullable(),
      after: z.string().nullable(),
      at: z.string(),
    })
    .nullable()
    .optional(),
  id: z.string(),
  kind: z.enum(["item", "job"]),
  source: z.string(),
  title: z.string(),
  stage: z.enum(["inbox", "next", "doing", "needs_me", "done"]),
  next: z.string(),
  updated_at: z.string(),
  done_at: z.string().nullable().optional(),
  session_link: z
    .object({
      session: z.string(),
      branch: z.string().nullable(),
      pr_repo: z.string().nullable(),
      pr_number: z.number().nullable(),
      session_id: z.string().nullable().optional(),
      last_heard_at: z.string().nullable().optional(),
      doing: z.string().nullable().optional(),
      session_status: z.string().nullable().optional().describe("running, idle, ended or not_heard_from"),
    })
    .nullable()
    .optional(),
  pr: z
    .object({
      repo: z.string(),
      number: z.number(),
      url: z.string(),
      // Plain strings, not enums: a state word from a newer Sazed must not fail the whole card.
      state: z.string().describe("open, draft, merged or closed"),
      checks: z
        .object({
          state: z.string().describe("passing, failing, running or none"),
          passed: z.number(),
          total: z.number(),
          runs: z.array(z.object({ name: z.string(), conclusion: z.string().nullable() })),
        })
        .nullable(),
      review: z
        .object({
          verdict: z.string().describe("approve, approve_with_nits or request_changes"),
          source: z.string().nullable(),
          url: z.string(),
        })
        .nullable(),
      additions: z.number().nullable(),
      deletions: z.number().nullable(),
      merged_at: z.string().nullable(),
      fetched_at: z.string().nullable(),
    })
    .nullable()
    .optional()
    .describe("Sazed's last snapshot of the card's PR; absent from older payloads"),
  repo: z.string().nullable(),
  item_type: z.string().nullable(),
  effort: z.string().nullable(),
  impact: z.string().nullable(),
  rank: z.number().nullable(),
  workstream_id: z.string().nullable(),
  actions: z.array(z.unknown()),
  job_id: z.string().nullable(),
  job_status: z.string().nullable(),
  ci_state: z.string().nullable(),
  fix_count: z.number().nullable(),
  pr_number: z.number().nullable(),
  pr_url: z.string().nullable(),
  pr_draft: z.boolean().nullable(),
  plan_id: z.string().nullable(),
  plan_section: z.string().nullable(),
  plan_version: z.number().nullable(),
  plan_approval: z
    .object({
      at: z.string(),
      by: z.string().describe("pryce or agent:<name>"),
      plan: z.string().nullable(),
      version: z.number().nullable(),
      section: z.string().nullable(),
      changed_since: z.boolean(),
    })
    .nullable()
    .optional()
    .describe("Who approved the card's plan; absent from payloads before slice 4"),
  started: z
    .object({ at: z.string(), by: z.string().describe("pryce or agent:<name>") })
    .nullable()
    .optional()
    .describe("Who started the card; absent from payloads before slice 4"),
  tier: tierWord.optional().describe("active when any of its projects is active, parked when none is, null with no project"),
  ready: z.boolean().optional().describe("Ready to pick up from Next; absent counts as ready"),
  moved_at: z.string().nullable().optional().describe("When the card last moved"),
  also_affects: z.array(z.string()).optional().describe("Slugs of the other projects the card touches"),
  merges: z.boolean().optional().describe("The card opens the console's merge view"),
  not_live: z.boolean().optional().describe("Merged, and its deploy failed"),
});

const workstream = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  position: z.number(),
  state: z.enum(["open", "done", "dropped"]),
  status: workstreamStatus,
  depends_on: z.array(z.string()),
  progress: boardProgress,
  bar: boardBar,
  cards: z.array(projectCard).optional().describe("Present when one project is fetched, absent in the list"),
});

const project = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  state: z.enum(["active", "paused", "done", "dropped"]),
  rank: z.number().nullable(),
  repos: z.array(z.string()),
  plan: z.string().nullable(),
  latest_update: z.string().nullable(),
  latest_update_at: z.string().nullable(),
  updated_at: z.string(),
  headline: z.string().describe("Plain line for when latest_update is null"),
  progress: boardProgress,
  bar: boardBar,
  steps_done: z.number(),
  steps_total: z.number(),
  current: z.object({ id: z.string(), title: z.string(), status: workstreamStatus }).nullable(),
  workstreams: z.array(workstream),
  dispatch_runs: z
    .array(
      z.object({
        plan: z.string(),
        updated_at: z.string(),
        tasks_total: z.number(),
        states: z.record(z.string(), z.number()),
        phases: z.record(z.string(), z.number()).optional(),
      })
    )
    .optional(),
  tier: tierWord.optional().describe("parked after 21 quiet days; null unless the project is active; absent counts as active"),
  last_activity_at: z.string().nullable().optional().describe("The newest card move, plan save or creation"),
  affected_by: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        stage: z.string(),
        home: z.string().describe("Slug of the card's home project"),
      })
    )
    .optional()
    .describe("Cards homed in other projects that list this one under also_affects"),
});

// The two new cards take stage and kind as plain strings and every PR detail as optional, so one
// new server word or a missing key draws as text instead of a fallback.
const needsYouItem = z.object({
  id: z.string(),
  kind: z.string().describe("item, job or dispatch"),
  title: z.string(),
  repo: z.string().nullable(),
  next: z.string(),
  question: z.string().nullable(),
  stage: z.string().nullish(),
  task: z.string().nullish().describe("A dispatch item's task"),
  job_id: z.string().nullish(),
  job_status: z.string().nullish(),
  updated_at: z.string().nullish(),
  pr: z
    .object({
      repo: z.string(),
      number: z.number(),
      url: z.string(),
      state: z.string(),
      checks: z.object({ state: z.string(), passed: z.number(), total: z.number() }).nullish(),
      review: z.object({ verdict: z.string() }).nullish(),
      additions: z.number().nullish(),
      deletions: z.number().nullish(),
    })
    .nullish(),
});

const needsYouView = z.object({
  needs: z.array(needsYouItem).describe("Needs-me cards and dispatch questions, trimmed to what the card draws"),
  needs_total: z.number().nullish().describe("How many needs there are when the list was cut"),
  question_total: z.number().int().nonnegative().nullish().describe("Questions among all needs, listed or not"),
  merge_total: z.number().int().nonnegative().nullish().describe("PRs ready to merge among all needs, listed or not"),
  merge_reviewed: z.number().int().nonnegative().nullish().describe("Of merge_total, how many carry a review verdict"),
  working: z.array(z.object({ kind: z.string().describe("job or dispatch"), title: z.string(), elapsed_s: z.number() })),
  working_total: z.number().int().nonnegative().nullish().describe("How many rows are running when the list was cut"),
  done: z.object({ succeeded: z.number(), failed: z.number(), window_hours: z.number().nullish() }),
  session_count: z.number().nullish().describe("Live Claude Code sessions"),
  open_url: z.string().nullish().describe("Console Home, https, in a ?page= or ?open= shape"),
});

const dispatchCardTask = z.object({
  id: z.string(),
  goal: z.string().describe("Its first sentence, at most 120 characters"),
  depends_on: z.array(z.string()),
  latest: z
    .object({
      state: z.string().describe("Sazed's run state: running, needs_input, succeeded, failed ..."),
      phase: z.string().describe("dispatch's word: running, waiting, done, landed, failed ..."),
      line: z.string(),
      received_at: z.string().nullish(),
    })
    .nullish()
    .describe("The current run's newest row; null before the task starts or after it was cleaned"),
  question: z.string().nullish().describe("What an asking task wants to know"),
  step: z.string().nullish().describe("The last tool step, at most 160 characters"),
  tools: z.number().nullish(),
  elapsed_s: z.number().nullish().describe("How long the current run has been going"),
});

const dispatchRunView = z.object({
  plan: z.string(),
  repo: z.string(),
  tasks_total: z.number().int().nonnegative(),
  updated_at: z.string().nullish(),
  now: z.string().nullish().describe("Server time, for last heard"),
  last_heard_at: z.string().nullish().describe("The newest received_at across the plan's rows and steps"),
  tasks: z.array(dispatchCardTask),
  open_url: z.string().nullish().describe("The plan in the console, https, as ?open=dispatch:<plan>"),
});

const prSnapshot = projectCard.shape.pr.unwrap().unwrap();
const cardPr = prSnapshot.extend({
  checks: prSnapshot.shape.checks.optional(),
  review: prSnapshot.shape.review.optional(),
  additions: z.number().nullish(),
  deletions: z.number().nullish(),
  merged_at: z.string().nullish(),
  fetched_at: z.string().nullish(),
});

const pullRequestView = projectCard
  .pick({ id: true, title: true, next: true, repo: true, job_id: true, job_status: true })
  .extend({
    stage: z.string().describe("inbox, next, doing, needs_me or done"),
    pr: cardPr.nullish().describe("Sazed's last snapshot of the card's PR; absent on most cards"),
    open_url: z.string().nullish().describe("The card in the console, https, as ?open=backlog:<id>"),
  });

const mapCardStage = z.enum(["inbox", "next", "doing", "needs_me", "done", "dismissed", "stale", "parked"]);

const resolvedMap = z.object({
  lanes: z.array(z.object({ id: z.string(), name: z.string(), sub: z.string().optional() })),
  stops: z.array(
    z.object({
      id: z.string(),
      lane: z.string().describe("The id of the lane the stop sits in"),
      title: z.string(),
      sub: z.string().optional(),
      note: z.string().optional(),
      links: z.array(z.string()).optional().describe("item:<uuid> or section:<id>"),
      status: workstreamStatus.optional().describe("Set by hand; the board decides it when the stop links a card"),
      resolved: z.object({
        status: workstreamStatus,
        progress: z.object({ done: z.number(), total: z.number() }),
        by_hand: z.boolean(),
        cards: z.array(z.object({ id: z.string(), title: z.string(), stage: mapCardStage })),
        note: z.string().optional(),
      }),
    })
  ),
  edges: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().optional() })),
  problems: z.array(z.object({ stop: z.string(), link: z.string() })).describe("Links that point at nothing"),
});

// Compile-time drift check: each schema must match its API type exactly, both ways.
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
true satisfies Same<z.infer<typeof calendarEvent>, CalendarEvent>;
true satisfies Same<z.infer<typeof task>, Task>;
true satisfies Same<z.infer<typeof emailMessage>, EmailMessage>;
true satisfies Same<z.infer<typeof upcomingPayment>, UpcomingPayment>;
true satisfies Same<z.infer<typeof project>, Omit<Project, "lines" | "waits" | "moved">>;
true satisfies Same<z.infer<typeof needsYouItem>, NeedsYouItem>;
true satisfies Same<z.infer<typeof needsYouView>, NeedsYouView>;
true satisfies Same<z.infer<typeof cardPr>, CardPr>;
true satisfies Same<z.infer<typeof dispatchCardTask>, DispatchCardTask>;
true satisfies Same<z.infer<typeof dispatchRunView>, DispatchRunView>;
true satisfies Same<z.infer<typeof pullRequestView>, PullRequestView>;
true satisfies Same<z.infer<typeof resolvedMap>, ResolvedMap>;

export interface WidgetDef {
  // Erased here because the catalog is heterogeneous; widget() has already checked the pair.
  component: React.ComponentType<any>;
  props: z.ZodType;
  ownership: "locked" | "ambient" | "agent" | "system";
  description: string;
  describe: (props: never) => string;
}

/** Ties a component to its schema: it won't compile unless the component accepts the schema's output. */
function widget<S extends z.ZodType>(
  def: Omit<WidgetDef, "component" | "props" | "describe"> & {
    component: React.ComponentType<z.output<S>>;
    props: S;
    describe: (props: z.output<S>) => string;
  }
): WidgetDef {
  return def;
}

export const WIDGET_CATALOG = {
  CalendarWidget: widget({
    component: CalendarWidget,
    props: z.object({
      events: z.array(calendarEvent),
      days: z.int().min(1).nullish().describe("Days the query covered; 1 draws today's strip, more groups by day. Absent: read from the events"),
    }),
    describe: (p) => `Calendar: ${p.events.length} events${p.events[0] ? `, first ${p.events[0].title}` : ""}`,
    ownership: "ambient",
    description: "Calendar events: today as a day strip with what is left, or several days grouped by day.",
  }),
  TaskWidget: widget({
    component: TaskWidget,
    props: z.object({ tasks: z.array(task), count: z.int() }),
    describe: (p) => `Tasks: ${p.count} due${p.tasks[0] ? `, first ${p.tasks[0].title}` : ""}`,
    ownership: "ambient",
    description: "Open tasks: how many are late or due today, a bar by due date, the most urgent rows, then a count.",
  }),
  EmailBadge: widget({
    component: EmailBadge,
    props: z.object({ count: z.int(), messages: z.array(emailMessage).optional() }),
    describe: (p) => `Mail: ${p.count} unread`,
    ownership: "ambient",
    description: "Unread email count and previews.",
  }),
  FinanceWidget: widget({
    component: FinanceWidget,
    props: z.object({ upcoming: z.array(upcomingPayment) }),
    describe: (p) => `Payments: ${p.upcoming.length} upcoming${p.upcoming[0] ? `, first ${p.upcoming[0].name}` : ""}`,
    ownership: "ambient",
    description: "Upcoming payments.",
  }),
  HomelabWidget: widget({
    component: HomelabWidget,
    props: z.object({
      summary: z.object({ up: z.int(), down: z.int(), unknown: z.int() }),
      services: z.array(homelabService),
      last_cycle_at: z.string().nullish().describe("ISO time of the last health check"),
    }),
    describe: (p) => `Homelab: ${p.summary.up} up, ${p.summary.down} down${p.services.filter((s) => s.up === false).map((s) => ` ${s.name}`).join(",")}`,
    ownership: "agent",
    description: "How many homelab services are up, and which are down.",
  }),
  JobWidget: widget({
    component: JobWidget,
    props: z.object({
      status: z.string(),
      kind: z.string(),
      job_id: z.string().nullish(),
      title: z.string().nullish(),
      pr_url: z.string().nullish(),
      ci_state: z.string().nullish(),
      question: z.string().nullish(),
      error: z.string().nullish(),
      recent_steps: z.array(z.string()).nullish().describe("The last few tool calls, 'tool: first argument', oldest first"),
      open_url: z.string().nullish().describe("The job's sheet in the console, ?open=job:<job_id>"),
      elapsed_s: z.number().min(0).nullish().describe("Seconds run so far; for needs_input, the length of the run that stopped to ask"),
      tools: z.int().min(0).nullish().describe("Tool calls the run made"),
      pause_reason: z.string().nullish().describe("Why a paused job stopped: timed_out, tool_cap or shutdown (resume_job continues it), or rate_limit (it resumes on its own)"),
    }),
    describe: (p) => `Job: ${p.title ?? p.kind}, ${p.status}`,
    ownership: "agent",
    description: "One worker job: its status, and any question, error or pull request.",
  }),
  JobsWidget: widget({
    component: JobsWidget,
    props: z.object({
      jobs: z.array(jobRow),
    }),
    describe: (p) => `Jobs: ${p.jobs.length}${p.jobs[0] ? `, latest ${p.jobs[0].title ?? p.jobs[0].job_id} ${p.jobs[0].status}` : ""}`,
    ownership: "agent",
    description: "Recent worker jobs and their status.",
  }),
  StorageWidget: widget({
    component: StorageWidget,
    props: z.object({
      pools: z.array(storagePool),
      media: z.object({
        free_bytes: z.number().nullish(),
        pool: z.string().nullish().describe("The pool behind the media disk"),
        series: sizedCount.nullish(),
        movies: sizedCount.nullish(),
        downloads: z
          .object({
            not_imported: sizedCount,
            torrents: z.int().nullish(),
            bytes: z.number().nullish(),
          })
          .nullish(),
      }),
      containers: z.array(storageContainer).nullish().describe("Each container's disk use"),
    }),
    describe: (p) => `Storage: ${p.pools.length} pools, ${p.media.downloads?.not_imported.count ?? 0} stuck downloads`,
    ownership: "agent",
    description: "Free space for media and per storage pool, and stuck downloads.",
  }),
  ContainerWidget: widget({
    component: ContainerWidget,
    props: z.object({
      vmid: z.int(),
      name: z.string(),
      status: z.string(),
      cpu_percent: z.number().nullish(),
      mem_used_bytes: z.number().nullish(),
      mem_total_bytes: z.number().nullish(),
      disk_used_bytes: z.number().nullish(),
      disk_total_bytes: z.number().nullish(),
      cpus: z.number().nullish(),
      uptime_seconds: z.number().nullish(),
      config: containerConfig.nullish(),
      recent_lifecycle: z.array(lifecycleEvent).nullish().describe("Recent start, stop and reboot tasks"),
    }),
    describe: (p) => `Container ${p.name}: ${p.status}`,
    ownership: "agent",
    description: "One homelab container: status, CPU, memory and disk.",
  }),
  InfoCard: widget({
    component: InfoCard,
    props: z.object({
      title: z.string(),
      subtitle: z.string().nullish(),
      stats: z
        .array(infoStat)
        .max(4)
        .nullish()
        .describe("Up to 4 headline numbers"),
      rows: z
        .array(z.object({ label: z.string(), value: z.string().nullish(), tone: tone.nullish() }))
        .max(6)
        .nullish()
        .describe("Up to 6 rows"),
      note: z.string().nullish(),
    }),
    describe: (p) => [p.title, ...(p.stats ?? []).map((x) => `${x.label} ${x.value}`)].join(", "),
    ownership: "agent",
    description: "A short general summary: a title, a few numbers and a few rows.",
  }),
  ConfirmCard: widget({
    component: ConfirmCard,
    props: z.object({
      tool: z.string(),
      title: z.string(),
      details: z.array(z.object({ label: z.string(), value: z.string() })),
      expires_at: z.string().nullish(),
    }),
    describe: (p) => `Waiting for yes or no: ${p.title}`,
    ownership: "system",
    description: "Asks the user to approve a sensitive tool call; the backend emits it, never the model.",
  }),
  ProjectsWidget: widget({
    component: ProjectsCard,
    props: z.object({ projects: z.array(z.union([project, projectFromBrief])) }),
    describe: (p) => `Projects: ${p.projects.length}${p.projects[0] ? `, first ${p.projects[0].title}` : ""}`,
    ownership: "agent",
    description: "Every project as a row: its state, a step track and the current step; the top five, then a count of the rest.",
  }),
  ProjectWidget: widget({
    component: ProjectWidget,
    props: z.union([project, projectFromBrief]),
    describe: (p) => `Project ${p.title}: ${p.headline}`,
    ownership: "agent",
    description: "One project: its steps as numbered squares, the current step with its card counts, and the latest update.",
  }),
  NeedsYouWidget: widget({
    component: NeedsYouWidget,
    props: needsYouView,
    describe: (p) => `Needs you: ${p.needs_total ?? p.needs.length}${p.needs[0] ? `, first ${p.needs[0].title}` : ""}`,
    ownership: "agent",
    description: "What waits on the user: the first question in full, merge calls with checks and size, and what is running.",
  }),
  PullRequestWidget: widget({
    component: PullRequestWidget,
    props: pullRequestView,
    describe: (p) => (p.pr ? `PR ${p.pr.repo}#${p.pr.number}: ${p.pr.state}` : `Card ${p.title}: no PR`),
    ownership: "agent",
    description: "One board card's pull request: the merge verdict, its checks, size and review; the card itself when it has no PR.",
  }),
  PlanMapWidget: widget({
    component: PlanMapWidget,
    props: z.object({
      slug: z.string(),
      version: z.number().describe("The plan version the map was read at"),
      title: z.string().nullish().describe("The plan's title; the slug when absent"),
      map: resolvedMap.nullable().describe("A plan's map as plan_map returns it, with each stop resolved from the board; null when the plan has none"),
    }),
    describe: (p) => `Plan map ${p.title ?? p.slug}: ${p.map ? countsLine(viewMap(p.map).stops) : "no map yet"}`,
    ownership: "agent",
    description: "One plan's map: a row of numbered squares per lane, each stop's status from the board, the lane's current stop named, and how many need the user.",
  }),
  DispatchRunWidget: widget({
    component: DispatchRunWidget,
    props: dispatchRunView,
    describe: (p) => `Dispatch ${p.plan}: ${p.tasks.filter((t) => t.latest?.phase === "landed").length} of ${Math.max(p.tasks_total, p.tasks.length)} landed`,
    ownership: "agent",
    description: "One dispatch run: how many tasks landed, one square per task, the asking task's question, working tasks with their last step.",
  }),
} satisfies Record<string, WidgetDef>;

export type WidgetName = keyof typeof WIDGET_CATALOG;

export function getWidget(name: string): WidgetDef | undefined {
  return Object.prototype.hasOwnProperty.call(WIDGET_CATALOG, name) ? WIDGET_CATALOG[name as WidgetName] : undefined;
}

/** Generates a catalog string for injection into the Sazed system prompt. */
export function getWidgetCatalogPrompt(): string {
  const entries = Object.entries(WIDGET_CATALOG)
    .filter(([, def]) => def.ownership !== "locked" && def.ownership !== "system")
    .map(([name, def]) => `- ${name}: ${def.description} Props: ${JSON.stringify(toStrictJsonSchema(def.props))}`)
    .join("\n");
  return (
    `Available UI widgets you may emit as ui_block SSE events:\n${entries}\n\n` +
    `To emit a widget: event: ui_block\\ndata: {"component":"WidgetName","props":{...}}`
  );
}

export function describeWidget(name: string, props: Record<string, unknown>): string {
  const entry = getWidget(name);
  if (!entry) return name;
  const parsed = entry.props.safeParse(props);
  return parsed.success ? entry.describe(parsed.data as never) : name;
}
