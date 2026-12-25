import { Action, ActionPanel, Icon, List } from "@raycast/api";
import { getFavicon, usePromise } from "@raycast/utils";
import { domain, history, openInPrism } from "./prism";

export default function Command() {
  const { data = [], isLoading } = usePromise(history);
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search Prism history">
      {data.slice(0, 500).map((h) => (
        <List.Item
          key={h.url}
          icon={getFavicon(h.url, { fallback: Icon.Clock })}
          title={h.title || h.url}
          subtitle={domain(h.url)}
          accessories={h.visitedAt ? [{ date: new Date(h.visitedAt) }] : []}
          keywords={[h.url]}
          actions={
            <ActionPanel>
              <Action title="Open in Prism" icon={Icon.Globe} onAction={() => openInPrism(h.url)} />
              <Action.CopyToClipboard title="Copy Address" content={h.url} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
