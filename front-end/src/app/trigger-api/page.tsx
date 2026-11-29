import { redirect } from "next/navigation";

export default function TriggerApiPage() {
  redirect("/component-kit?tab=triggers");
}
