import { loadData, loadRun } from "../lib/load";
import Demo from "./demo";

export default function Page() {
  const { key, ...data } = loadData();
  return <Demo data={data} answerKey={key} claude={loadRun("claude")} />;
}
