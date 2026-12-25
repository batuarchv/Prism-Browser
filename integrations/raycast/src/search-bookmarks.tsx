import { Action, ActionPanel, Icon, List } from "@raycast/api";
import { getFavicon, usePromise } from "@raycast/utils";
import { bookmarks, domain, openInPrism } from "./prism";

export default function Command() {
  const { data = [], isLoading } = usePromise(bookmarks);
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search Prism bookmarks">
      {data.map((b) => (
        <List.Item
          key={b.id}
          icon={getFavicon(b.url, { fallback: Icon.Bookmark })}
          title={b.title || b.url}
          subtitle={domain(b.url)}
          accessories={[...(b.favorite ? [{ icon: Icon.Star, tooltip: "Favorite" }] : []), ...(b.folder ? [{ tag: b.folder }] : [])]}
          keywords={[b.url, b.folder]}
          actions={
            <ActionPanel>
              <Action title="Open in Prism" icon={Icon.Globe} onAction={() => openInPrism(b.url)} />
              <Action.CopyToClipboard title="Copy Address" content={b.url} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
