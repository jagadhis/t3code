import { createFileRoute } from "@tanstack/react-router";

import { CrewPage } from "../crew/CrewPage";

export const Route = createFileRoute("/_chat/crew")({
  component: CrewPage,
});
