import { useSyncExternalStore } from "react";

const read = () => location.hash.replace(/^#\/?/, "");
const subscribe = (cb: () => void) => {
  addEventListener("hashchange", cb);
  return () => removeEventListener("hashchange", cb);
};

export function useRoute() {
  const raw = useSyncExternalStore(subscribe, read);
  const [path, query = ""] = raw.split("?");
  return { path, parts: path.split("/").filter(Boolean), query: new URLSearchParams(query) };
}
export const href = (to: string) => `#/${to}`;
export const go = (to: string) => {
  location.hash = `/${to}`;
};
