import { LaunchProps, open } from "@raycast/api";
import { openInPrism, searchInPrism } from "./prism";

// An address opens as a page, anything else is searched; with nothing typed, Prism opens a new tab.
export default async function Command(props: LaunchProps<{ arguments: { query?: string } }>) {
  const query = (props.arguments.query || "").trim();
  if (!query) return open("prism://new-tab");
  const looksLikeAddress = /^https?:\/\//i.test(query) || (/^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(query) && !query.includes(" "));
  if (looksLikeAddress) return openInPrism(/^https?:\/\//i.test(query) ? query : `https://${query}`);
  return searchInPrism(query);
}
