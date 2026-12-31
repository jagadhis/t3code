import * as Schema from "effect/Schema";
import { useLocalStorage } from "./useLocalStorage";

export function useHideEmptyProjects() {
  return useLocalStorage("t3.sidebar.hideEmptyProjects", true, Schema.Boolean);
}
