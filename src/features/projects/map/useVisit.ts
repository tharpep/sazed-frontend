import { useCallback, useEffect, useState } from "react";

import { lookAtProject, type Moved, type ProjectMap } from "@/api/projectMap";

import { stamp } from "./useProjectMap";

const LOOK_MS = 300_000;

interface Opening {
  slug: string | null;
}

interface Heard {
  opening: Opening;
  moved: Moved | null | undefined;
  sent: number;
  answered: number;
}

interface Opened {
  opening: Opening;
  since: string;
  ref: string;
}

export function useVisit(slug: string | null) {
  const [opening, setOpening] = useState<Opening>({ slug });
  if (opening.slug !== slug) setOpening({ slug });
  const [heard, setHeard] = useState<Heard | null>(null);
  const [opened, setOpened] = useState<Opened[]>([]);

  const look = useCallback(
    (ref?: string) => {
      if (!opening.slug) return;
      const sent = stamp();
      lookAtProject(opening.slug, ref).then(
        (moved) => {
          const next = { opening, moved, sent, answered: stamp() };
          setHeard((was) => (was && was.sent > sent ? was : next));
        },
        () => {
          const none = { opening, moved: undefined, sent, answered: Infinity };
          setHeard((was) => (was && (was.opening === opening || was.sent > sent) ? was : none));
        }
      );
    },
    [opening]
  );

  useEffect(() => {
    if (!opening.slug) return;
    let lookedAt = -Infinity;
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      lookedAt = Date.now();
      clearInterval(timer);
      timer = setInterval(() => !document.hidden && tick(), LOOK_MS);
      look();
    };
    const shownAgain = () => !document.hidden && Date.now() - lookedAt > LOOK_MS && tick();
    shownAgain();
    document.addEventListener("visibilitychange", shownAgain);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", shownAgain);
    };
  }, [opening, look]);

  const see = useCallback(
    (data: ProjectMap | null, asked: number): ProjectMap | null => {
      if (!data) return null;
      if (heard?.opening !== opening) return { ...data, moved: undefined };
      const moved = asked > heard.answered ? data.moved : heard.moved;
      if (!moved) return { ...data, moved };
      const refs = opened.filter((o) => o.opening === opening && o.since === moved.since).map((o) => o.ref);
      return { ...data, moved: { ...moved, opened: [...moved.opened, ...refs] } };
    },
    [opening, heard, opened]
  );

  const open = useCallback(
    (ref: string, since: string) => {
      setOpened((was) => [...was, { opening, since, ref }]);
      look(ref);
    },
    [opening, look]
  );

  return { see, open, waiting: heard?.opening !== opening };
}

export type Visit = ReturnType<typeof useVisit>;
