"use client";
/** The Chief of staff: runs each step in order, a few decks at a time, and saves as it goes. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StepInput } from "../lib/agents";
import { applyPins, type Choice, learn, type Pins } from "../lib/learn";
import { checkedMarks, groupOf, mapKey, moneyFacts, toScored } from "../lib/rules";
import { DAY } from "../lib/today";
import { olderDeck, takeOver } from "../lib/versions";
import type { Comparable, Deal, Prep, Reading, Review, Scorecard, SectorMap } from "../lib/types";
import { readPdf } from "./pdf";
import { SAMPLE_AGE, SAMPLE_CALL, sampleId, SAMPLES } from "./samples";
import { forget, forgetAll, load, save } from "./store";

type Desk = { deals: Deal[]; maps: Record<string, SectorMap>; choices: Choice[]; pins: Pins; booking: string; you: string };
const EMPTY: Desk = { deals: [], maps: {}, choices: [], pins: {}, booking: "", you: "" };
const MOST_AT_ONCE = 12;
const READ_TOGETHER = 3;
const SCORE_TOGETHER = 6;

/** What the AI worked out about a deck. Kept after the deck is removed, so adding it again costs nothing. */
type Past = Pick<Deal, "reading" | "comparable" | "card" | "prep">;
const pastKey = (id: string) => `past:${id}`;
/** The same file always gets the same id. */
const fileId = async (data: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

async function agent<T>(body: StepInput, sample: boolean): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/agent", { method: "POST", headers: { "content-type": "application/json", ...(sample ? { "x-sample": "1" } : {}) }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Couldn’t reach the AI. Check your connection and try again.");
  }
  const reply = (await response.json().catch(() => null)) as { data?: T; error?: string } | null;
  if (!response.ok || !reply?.data) throw new Error(reply?.error ?? "The AI couldn’t finish this step.");
  return reply.data;
}

const chunks = <T,>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
const by = <T,>(items: T[], key: (t: T) => string) => [...new Set(items.map(key))].map((k) => [k, items.filter((i) => key(i) === k)] as const);

export function useDesk() {
  const [desk, setDesk] = useState<Desk>(EMPTY);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The steps below run for minutes, so they need the latest state and not the one they started with.
  const now = useRef(desk);
  const queue = useRef(Promise.resolve());
  // Opening a PDF takes a moment, so a second click must not start the samples again.
  const opening = useRef(false);
  const [opened, setOpened] = useState(0);

  const change = useCallback((f: (d: Desk) => Desk) => {
    now.current = f(now.current);
    setDesk(now.current);
    save("desk", now.current).catch(() => setNotice("This browser won’t let the page save, so your deals will be gone when you close it."));
  }, []);
  const edit = useCallback((id: string, patch: Partial<Deal>) => change((d) => ({ ...d, deals: d.deals.map((x) => (x.id === id ? { ...x, ...patch } : x)) })), [change]);
  const get = (id: string) => now.current.deals.find((d) => d.id === id);

  useEffect(() => {
    load<Desk>("desk")
      .then((saved) => {
        if (!saved) return;
        const once = saved.deals.filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i);
        const deals = once.map((d): Deal => ({ ...d, invitedAt: d.invitedAt ?? null, previous: d.previous ?? null, separate: d.separate ?? false, ...(d.step === "ready" || d.step === "failed" ? {} : { step: "failed" as const, error: "The page was closed before this finished." }) }));
        now.current = { ...EMPTY, ...saved, deals };
        setDesk(now.current);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  /** If this is a newer deck from a company already in the list, it takes the old one's place. */
  const replaceOlder = (id: string) => {
    const deal = get(id);
    const old = deal && olderDeck(deal, now.current.deals);
    if (!deal || !old) return;
    const choice = now.current.choices.find((c) => c.deal === old.id);
    const next = takeOver(deal, old, choice?.pick);
    change((d) => ({
      ...d,
      deals: d.deals.filter((x) => x.id !== old.id).map((x) => (x.id === id ? next.deal : x)),
      choices: d.choices.flatMap((c) => (c.deal !== old.id ? [c] : next.keepChoice ? [{ ...c, deal: id }] : [])),
    }));
    if (old.previous) forget(`pictures:${old.previous.id}`).catch(() => {});
    setNotice(`${deal.reading!.company} sent an updated deck, so it replaced the old one. ${next.keepChoice ? "Your progress was kept." : "You had set this deal aside, so it’s back in your list to review."}`);
  };

  /** Read each deck, then map each industry, then score each group. A deck that fails doesn't hold up the others. */
  const process = async (ids: string[]) => {
    const still = () => ids.map(get).filter((d): d is Deal => !!d && d.step !== "failed");
    const fail = (deals: Deal[], e: unknown) => deals.forEach((d) => edit(d.id, { step: "failed", error: message(e) }));

    const waiting = still().filter((d) => !d.reading);
    await Promise.all(
      Array.from({ length: READ_TOGETHER }, async () => {
        for (let d = waiting.shift(); d; d = waiting.shift()) {
          try {
            const pictures = ((await load<string[]>(`pictures:${d.id}`).catch(() => null)) ?? []).map((p) => p.slice(p.indexOf(",") + 1));
            const reading = await agent<Reading>({ step: "read", slides: d.slides, pictures: d.sample ? [] : pictures }, d.sample);
            if (!reading.is_pitch) throw new Error("This doesn’t look like a pitch deck.");
            edit(d.id, { reading, step: "mapping" });
          } catch (e) {
            fail([d], e);
          }
        }
      }),
    );

    ids.forEach(replaceOlder);

    for (const [key, group] of by(still().filter((d) => !d.card), (d) => mapKey(d.reading!))) {
      group.forEach((d) => edit(d.id, { step: "mapping" }));
      try {
        const known = now.current.maps[key] ?? null;
        const startups = [...group].sort((a, b) => a.id.localeCompare(b.id)).map((d) => ({ deal: d.id, company: d.reading!.company ?? d.file, what: d.reading!.what ?? "" }));
        const { map, comparables } = await agent<{ map: SectorMap; comparables: Comparable[] }>({ step: "map", sector: group[0].reading!.sector ?? "Other", country: group[0].reading!.country ?? "India", known, startups }, group.every((d) => d.sample));
        change((s) => ({ ...s, maps: { ...s.maps, [key]: map } }));
        group.forEach((d) => {
          const c = comparables.find((x) => x.deal === d.id);
          edit(d.id, { step: "scoring", comparable: c ? { name: c.name, what: c.what, source: c.source } : null });
        });
      } catch (e) {
        fail(group, e);
      }
    }

    for (const [group, members] of by(still().filter((d) => !d.card), (d) => groupOf(d.reading!))) {
      for (const some of chunks([...members].sort((a, b) => a.id.localeCompare(b.id)), SCORE_TOGETHER)) {
        try {
          const peers = now.current.deals.filter((p) => p.card && p.reading && groupOf(p.reading) === group).sort((a, b) => a.id.localeCompare(b.id)).slice(0, MOST_AT_ONCE);
          const { startups } = await agent<{ startups: (Scorecard & { deal: string })[] }>(
            {
              step: "score",
              research: now.current.maps[mapKey(some[0].reading!)],
              startups: some.map((d) => ({ deal: d.id, reading: d.reading!, slides: d.slides, comparable: get(d.id)?.comparable ?? null, worked_out: d.reading!.money && moneyFacts(d.reading!.money) })),
              scored_earlier: peers.map((p) => ({ company: p.reading!.company ?? "", what: p.reading!.what ?? "", scores: checkedMarks(p, now.current.maps) })),
            },
            [...some, ...peers].every((d) => d.sample),
          );
          for (const { deal, ...card } of startups) edit(deal, { card, step: "ready", error: null });
        } catch (e) {
          fail(some, e);
        }
      }
    }
  };
  const enqueue = (ids: string[]) => {
    queue.current = queue.current.then(() => process(ids)).catch((e) => setNotice(message(e)));
  };

  const add = async (files: { name: string; data: () => Promise<ArrayBuffer>; sample?: string }[]) => {
    setNotice(files.length > MOST_AT_ONCE ? `Only the first ${MOST_AT_ONCE} were added. Add the rest when these are done.` : null);
    const ids: string[] = [];
    let repeats = 0;
    setOpened((n) => n + 1);
    for (const f of files.slice(0, MOST_AT_ONCE)) {
      try {
        const data = await f.data();
        const id = f.sample ? sampleId(f.sample) : await fileId(data);
        const { slides, pictures } = await readPdf(data);
        const words = slides.join("");
        const known = (d: Deal) => d.id === id || (words !== "" && d.slides.join("") === words);
        if (now.current.deals.some((d) => known(d) || (d.previous && known(d.previous)))) {
          repeats++;
          continue;
        }
        const past = await load<Past>(pastKey(id)).catch(() => undefined);
        await save(`pictures:${id}`, pictures).catch(() => {});
        // The same file may have been dropped twice while this one was opening.
        if (get(id)) continue;
        const deal: Deal = { id, file: f.name, sample: !!f.sample, added: Date.now() - (f.sample ? (SAMPLE_AGE[f.sample] ?? 0) * DAY : 0), slides, step: past ? "ready" : "reading", error: null, reading: null, comparable: null, card: null, prep: null, ...past, ticked: [], ownQuestions: "", callAt: "", transcript: "", review: null, ownTeamScore: null, notes: "", outcome: null, invitedAt: null, previous: null, separate: false };
        change((s) => ({ ...s, deals: [...s.deals, deal] }));
        if (past) replaceOlder(id);
        else ids.push(id);
      } catch {
        setNotice(`${f.name} couldn’t be opened. Decks need to be PDFs without a password.`);
      }
    }
    if (repeats) setNotice(repeats === 1 ? "One deck was already in your list, so it wasn’t added again." : `${repeats} decks were already in your list, so they weren’t added again.`);
    setOpened((n) => n - 1);
    if (ids.length) enqueue(ids);
  };

  const scored = useMemo(() => toScored(desk.deals, desk.maps), [desk.deals, desk.maps]);
  const learned = useMemo(() => learn(desk.choices.filter((c) => scored.some((s) => s.id === c.deal)), scored), [desk.choices, scored]);
  const weights = useMemo(() => applyPins(learned.weights, desk.pins), [learned, desk.pins]);

  return {
    ...desk,
    ready,
    notice,
    setNotice,
    scored,
    weights,
    steps: learned.steps,
    opening: opened > 0,
    busy: desk.deals.some((d) => d.step !== "ready" && d.step !== "failed"),
    edit,
    addFiles: (files: File[]) => {
      const pdfs = files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
      if (pdfs.length < files.length) setNotice("Only PDFs can be added. Export a PowerPoint or Google Slides deck as a PDF first.");
      return pdfs.length ? add(pdfs.map((f) => ({ name: f.name, data: () => f.arrayBuffer() }))) : Promise.resolve();
    },
    addSamples: async () => {
      if (opening.current) return;
      opening.current = true;
      await add(
        SAMPLES.map((s) => ({
          name: `${s}.pdf`,
          sample: s,
          data: async () => {
            const r = await fetch(`/samples/${s}.pdf`);
            if (!r.ok) throw new Error("missing");
            return r.arrayBuffer();
          },
        })),
      );
      opening.current = false;
    },
    retry: (id: string) => {
      edit(id, { step: get(id)?.reading ? "mapping" : "reading", error: null });
      enqueue([id]);
    },
    remove: (id: string) => {
      const d = get(id);
      if (d?.card) save(pastKey(id), { reading: d.reading, comparable: d.comparable, card: d.card, prep: d.prep } satisfies Past).catch(() => {});
      // A newer deck that couldn't be read gives the old one its place back.
      const back = d?.step === "failed" && d.previous ? [d.previous] : [];
      change((s) => ({ ...s, deals: [...s.deals.filter((x) => x.id !== id), ...back], choices: s.choices.flatMap((c) => (c.deal !== id ? [c] : back.length ? [{ ...c, deal: back[0].id }] : [])) }));
      if (d?.previous && !back.length) forget(`pictures:${d.previous.id}`).catch(() => {});
      forget(`pictures:${id}`).catch(() => {});
    },
    /** Undoes a replacement when two companies only share a name. */
    keepBoth: (id: string) => {
      const d = get(id);
      if (!d?.previous) return;
      const old = { ...d.previous, separate: true };
      const fresh = { ...d, previous: null, separate: true, added: Date.now(), invitedAt: null, callAt: "", ownQuestions: "", transcript: "", review: null, ownTeamScore: null, notes: "", outcome: null };
      change((s) => ({ ...s, deals: [...s.deals.map((x) => (x.id === id ? fresh : x)), old], choices: s.choices.map((c) => (c.deal === id ? { ...c, deal: old.id } : c)) }));
    },
    clear: () => {
      now.current = EMPTY;
      setDesk(EMPTY);
      forgetAll().catch(() => {});
    },
    /** The invite or a nudge is on its way, so the wait for a booking starts now. */
    invited: (id: string) => edit(id, { invitedAt: Date.now() }),
    choose: (choice: Choice) => change((d) => ({ ...d, choices: [...d.choices.filter((c) => c.deal !== choice.deal), choice] })),
    undo: (deal: string) => change((d) => ({ ...d, choices: d.choices.filter((c) => c.deal !== deal), deals: d.deals.map((x) => (x.id === deal ? { ...x, invitedAt: null } : x)) })),
    set: (patch: Partial<Pick<Desk, "pins" | "booking" | "you">>) => change((d) => ({ ...d, ...patch })),
    prepare: async (id: string) => {
      const d = get(id)!;
      edit(id, { prep: await agent<Prep>({ step: "prep", reading: d.reading!, slides: d.slides, scorecard: d.card! }, d.sample) });
    },
    review: async (id: string) => {
      const d = get(id)!;
      const transcript = d.transcript.trim();
      const sampleCall = d.sample && id === SAMPLE_CALL.deal && transcript === (await fetch(SAMPLE_CALL.file).then((r) => r.text()).catch(() => "")).trim();
      const review = await agent<Review>({ step: "review", reading: d.reading!, scorecard: d.card!, comparable: d.comparable, transcript }, sampleCall);
      edit(id, { transcript, review });
    },
  };
}
export type DeskState = ReturnType<typeof useDesk>;
