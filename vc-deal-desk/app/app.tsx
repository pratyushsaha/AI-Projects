"use client";
import { useEffect, useRef, useState } from "react";
import type { AiAgent } from "../lib/prompts";
import { About } from "./about";
import { Deals } from "./deals";
import { Panel } from "./panel";
import { useDesk } from "./use-desk";
import { Weights } from "./weights";

const PAGES = ["Deals", "What counts for me", "How it works"] as const;

export function App({ instructions }: { instructions: Record<AiAgent, string> }) {
  const desk = useDesk();
  const [page, setPage] = useState<(typeof PAGES)[number]>("Deals");
  const [opened, setOpened] = useState<{ id: string; time: number } | null>(null);
  const openId = opened?.id ?? null;
  const [dragging, setDragging] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);
  const deal = desk.deals.find((d) => d.id === openId);

  // Dropping a file anywhere adds it. Without this, the browser would leave the page to show the PDF.
  const add = useRef(desk.addFiles);
  add.current = desk.addFiles;
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => !e.relatedTarget && setDragging(false);
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDragging(false);
      setPage("Deals");
      add.current([...e.dataTransfer.files]);
    };
    addEventListener("dragover", over);
    addEventListener("dragleave", leave);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", over);
      removeEventListener("dragleave", leave);
      removeEventListener("drop", drop);
    };
  }, []);

  const showPanel = page === "Deals" && deal;
  return (
    <div className={showPanel ? "app open" : "app"}>
      <nav className="rail">
        <p className="brand">Deal desk</p>
        {PAGES.map((p) => (
          <button key={p} aria-current={p === page ? "page" : undefined} onClick={() => setPage(p)}>
            {p}
          </button>
        ))}
        <p className="foot">Your decks are saved only in this browser. To read one, the page sends its slides to Claude, Anthropic’s AI.</p>
      </nav>
      <main>
        {desk.notice && (
          <p className="notice" role="status">
            {desk.notice}
            <button className="link" onClick={() => desk.setNotice(null)}>
              Close
            </button>
          </p>
        )}
        {desk.ready && page === "Deals" && <Deals desk={desk} open={(id) => setOpened({ id, time: Date.now() })} openId={openId} choose={() => chooser.current?.click()} />}
        {page === "What counts for me" && <Weights desk={desk} />}
        {page === "How it works" && <About instructions={instructions} desk={desk} />}
      </main>
      {showPanel && <Panel key={`${deal.id} ${opened?.time}`} deal={deal} desk={desk} close={() => setOpened(null)} />}
      <input
        ref={chooser}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          desk.addFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {dragging && <div className="drop">Drop your decks to add them</div>}
    </div>
  );
}
