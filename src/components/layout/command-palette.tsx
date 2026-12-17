"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Command as CommandMenu } from "cmdk";
import { Search, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useStore } from "zustand";
import { IconButton } from "@/components/ui/icon-button";
import { Kbd } from "@/components/ui/kbd";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import {
  detectPlatform,
  formatCombo,
  parseCombo,
  type Platform,
} from "@/lib/shortcuts";
import {
  commandStore,
  type Command,
  type CommandGroup,
} from "@/stores/command-store";
import {
  commandUiStore,
  setCommandPaletteOpen,
  setShortcutsDialogOpen,
} from "@/stores/command-ui-store";

const GROUP_ORDER: readonly CommandGroup[] = [
  "Navigation",
  "Color",
  "Palette",
  "Tools",
  "View",
  "Help",
];

function formatCommandShortcut(
  shortcut: string | readonly string[] | undefined,
  platform: Platform,
): string[] | null {
  if (!shortcut) return null;
  const first = typeof shortcut === "string" ? shortcut : shortcut[0];
  if (!first) return null;
  return formatCombo(parseCombo(first), platform);
}

function groupCommands(
  commands: readonly Command[],
): Array<{ group: CommandGroup; items: Command[] }> {
  const byGroup = new Map<CommandGroup, Command[]>();
  for (const command of commands) {
    if (command.hidden === true) continue;
    if (command.enabled && !command.enabled()) continue;
    const list = byGroup.get(command.group) ?? [];
    list.push(command);
    byGroup.set(command.group, list);
  }
  const result: Array<{ group: CommandGroup; items: Command[] }> = [];
  for (const group of GROUP_ORDER) {
    const items = byGroup.get(group);
    if (items && items.length > 0) {
      result.push({ group, items });
    }
  }
  return result;
}

function usePlatform(): Platform {
  return useSyncExternalStore<Platform>(
    () => () => {},
    () => detectPlatform(navigator),
    () => "other",
  );
}

export function CommandPalette() {
  const open = useStore(commandUiStore, (state) => state.paletteOpen);
  const commands = useStore(commandStore, (state) => state.commands);
  const platform = usePlatform();

  const groups = useMemo(() => groupCommands(commands), [commands]);

  return (
    <Dialog.Root open={open} onOpenChange={setCommandPaletteOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-overlay fixed inset-0 z-50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="bg-surface border-line-strong fixed top-[15vh] left-1/2 z-50 w-[min(92vw,36rem)] -translate-x-1/2 overflow-hidden rounded-xl border"
        >
          <VisuallyHidden>
            <Dialog.Title>Command palette</Dialog.Title>
          </VisuallyHidden>
          <CommandMenu
            label="Command palette"
            className="flex max-h-[65vh] flex-col"
          >
            <div className="border-line flex items-center gap-2 border-b px-3">
              <Search aria-hidden="true" className="text-muted size-4 shrink-0" />
              <CommandMenu.Input
                placeholder="Type a command or search..."
                className="text-fg placeholder:text-muted h-11 w-full bg-transparent text-sm outline-none"
              />
              <Kbd>Esc</Kbd>
            </div>
            <CommandMenu.List className="overflow-y-auto p-2">
              <CommandMenu.Empty className="text-muted py-8 text-center text-sm">
                No matching commands.
              </CommandMenu.Empty>
              {groups.map(({ group, items }) => (
                <CommandMenu.Group
                  key={group}
                  heading={group}
                  className="[&_[cmdk-group-heading]]:text-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium"
                >
                  {items.map((item) => {
                    const shortcutLabel = formatCommandShortcut(
                      item.shortcut,
                      platform,
                    );
                    return (
                      <CommandMenu.Item
                        key={item.id}
                        value={[item.title, item.group, ...(item.keywords ?? [])].join(" ")}
                        onSelect={() => {
                          setCommandPaletteOpen(false);
                          item.run();
                        }}
                        className="aria-selected:bg-hover text-fg flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm"
                      >
                        <span>{item.title}</span>
                        {shortcutLabel ? (
                          <span className="flex items-center gap-1">
                            {shortcutLabel.map((key) => (
                              <Kbd key={key}>{key}</Kbd>
                            ))}
                          </span>
                        ) : null}
                      </CommandMenu.Item>
                    );
                  })}
                </CommandMenu.Group>
              ))}
            </CommandMenu.List>
          </CommandMenu>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ShortcutsDialog() {
  const open = useStore(commandUiStore, (state) => state.shortcutsOpen);
  const commands = useStore(commandStore, (state) => state.commands);
  const platform = usePlatform();

  const groups = useMemo(() => {
    return groupCommands(commands)
      .map(({ group, items }) => ({
        group,
        items: items.filter((item) => Boolean(item.shortcut)),
      }))
      .filter(({ items }) => items.length > 0);
  }, [commands]);

  return (
    <Dialog.Root open={open} onOpenChange={setShortcutsDialogOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-overlay fixed inset-0 z-50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="bg-surface border-line-strong fixed top-1/2 left-1/2 z-50 flex max-h-[80vh] w-[min(92vw,32rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border"
        >
          <div className="border-line flex items-center justify-between border-b px-4 py-3">
            <Dialog.Title className="text-base font-semibold">
              Keyboard shortcuts
            </Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label="Close shortcuts dialog" size="sm">
                <X aria-hidden="true" className="size-4" />
              </IconButton>
            </Dialog.Close>
          </div>
          <div className="flex flex-col gap-5 overflow-y-auto p-4">
            {groups.map(({ group, items }) => (
              <section key={group} className="flex flex-col gap-2">
                <h3 className="text-muted text-xs font-medium tracking-wide uppercase">
                  {group}
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {items.map((item) => {
                    const shortcutLabel = formatCommandShortcut(
                      item.shortcut,
                      platform,
                    );
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-1 text-sm"
                      >
                        <span>{item.title}</span>
                        {shortcutLabel ? (
                          <span className="flex items-center gap-1">
                            {shortcutLabel.map((key) => (
                              <Kbd key={key}>{key}</Kbd>
                            ))}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
