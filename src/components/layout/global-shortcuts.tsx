"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { allNavItems } from "@/lib/nav";
import { detectPlatform } from "@/lib/shortcuts";
import { registerCommands, resolveCommand, type Command } from "@/stores/command-store";
import {
  setShortcutsDialogOpen,
  toggleCommandPalette,
} from "@/stores/command-ui-store";
import { setThemePreference } from "./theme-toggle";

export function GlobalShortcuts() {
  const router = useRouter();

  useEffect(() => {
    const navCommands: Command[] = allNavItems().map((item) => ({
      id: `nav.${item.href}`,
      title: `Go to ${item.label}`,
      group: "Navigation",
      keywords: item.keywords,
      run: () => router.push(item.href),
    }));

    const globalCommands: Command[] = [
      ...navCommands,
      {
        id: "view.command-palette",
        title: "Open command palette",
        group: "View",
        shortcut: ["mod+k", "/"],
        allowInInputs: false,
        keywords: ["search", "commands", "jump"],
        run: toggleCommandPalette,
      },
      {
        id: "view.theme-light",
        title: "Use light theme",
        group: "View",
        keywords: ["theme", "appearance", "day"],
        run: () => setThemePreference("light"),
      },
      {
        id: "view.theme-dark",
        title: "Use dark theme",
        group: "View",
        keywords: ["theme", "appearance", "night"],
        run: () => setThemePreference("dark"),
      },
      {
        id: "view.theme-system",
        title: "Use system theme",
        group: "View",
        keywords: ["theme", "appearance", "auto"],
        run: () => setThemePreference("system"),
      },
      {
        id: "help.shortcuts",
        title: "Show keyboard shortcuts",
        group: "Help",
        shortcut: "?",
        keywords: ["help", "keys", "hotkeys"],
        run: () => setShortcutsDialogOpen(true),
      },
    ];

    const unregister = registerCommands(globalCommands);
    const platform = detectPlatform(navigator);

    function handleKeyDown(event: KeyboardEvent) {
      // Allow Mod+K even inside inputs so the command palette is always reachable.
      const modK =
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k";
      if (modK) {
        event.preventDefault();
        toggleCommandPalette();
        return;
      }

      const command = resolveCommand(
        event,
        event.target as EventTarget & Partial<Element>,
        platform,
      );
      if (!command) return;
      event.preventDefault();
      command.run();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      unregister();
    };
  }, [router]);

  return null;
}
