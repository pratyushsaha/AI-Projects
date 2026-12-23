import { loadData, loadRun } from "../lib/load";
import { reconcile } from "../lib/reconcile";
import Demo from "./demo";

export default function Page() {
  const { key, ...data } = loadData();
  const result = reconcile(data);
  if (result.status !== "complete") throw new Error("Data files are incomplete");
  return <Demo data={data} result={result} answerKey={key} claude={loadRun("claude")} />;
}
