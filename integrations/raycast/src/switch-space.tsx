import { Action, ActionPanel, Icon, List, closeMainWindow } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { listSpaces, showSpace } from "./prism";

export default function Command() {
  const { data = [], isLoading } = usePromise(listSpaces);
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Switch Prism space">
      {data.map((name) => (
        <List.Item
          key={name}
          icon={Icon.AppWindowGrid2x2}
          title={name}
          actions={
            <ActionPanel>
              <Action title="Show Space" icon={Icon.ArrowRight} onAction={async () => { await showSpace(name); await closeMainWindow(); }} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
