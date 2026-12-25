import { INSTRUCTIONS } from "../lib/prompts";
import { App } from "./app";

export default function Page() {
  return <App instructions={INSTRUCTIONS} />;
}
