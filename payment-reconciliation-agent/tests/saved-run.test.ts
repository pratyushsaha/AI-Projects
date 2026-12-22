import { expect, it } from "vitest";
import { loadData, loadRun } from "../lib/load";
import { reconcile } from "../lib/reconcile";
import { needsInvestigation } from "../lib/rules";

it("the saved Claude run matches the current data and answers every gap", () => {
  const result = reconcile(loadData());
  if (result.status !== "complete") throw new Error("incomplete");
  const run = loadRun("claude");
  expect(run, "The data changed. Record a new run with `npm run record`.").not.toBeNull();
  expect(Object.keys(run!.investigations).sort()).toEqual(result.gaps.filter(needsInvestigation).map((g) => g.ref).sort());
});
