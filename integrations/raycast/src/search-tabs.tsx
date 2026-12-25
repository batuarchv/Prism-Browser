import { Action, ActionPanel, Icon, List, closeMainWindow, showToast, Toast } from "@raycast/api";
import { getFavicon, usePromise } from "@raycast/utils";
import { activateTab, domain, listTabs } from "./prism";

export default function Command() {
  const { data = [], isLoading, error } = usePromise(listTabs);
  if (error) showToast({ style: Toast.Style.Failure, title: "Prism didn’t answer", message: "Open Prism, then try again." });
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search Prism tabs">
      {data.map((t) => (
        <List.Item
          key={t.tabId}
          icon={getFavicon(t.url, { fallback: Icon.Globe })}
          title={t.title || t.url}
          subtitle={domain(t.url)}
          accessories={[{ tag: t.space }, ...(t.active ? [{ icon: Icon.Eye, tooltip: "In front" }] : [])]}
          keywords={[t.url, t.space]}
          actions={
            <ActionPanel>
              <Action title="Show Tab" icon={Icon.ArrowRight} onAction={async () => { await activateTab(t.tabId); await closeMainWindow(); }} />
              <Action.CopyToClipboard title="Copy Address" content={t.url} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
