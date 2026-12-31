import { Workbench } from "@/components/Workbench";
import { loadWorkbenchData } from "@/lib/workbench-data";

export const revalidate = 300;

export default async function HomePage() {
  return <Workbench {...await loadWorkbenchData("gpt")} initialChannel="gpt" />;
}
