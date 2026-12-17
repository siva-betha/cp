import { createStore } from "zustand/vanilla";

/**
 * Open state of the two global overlays. A vanilla store so that any module
 * (the header button, a keyboard shortcut, a command) can open or close them
 * without prop drilling.
 */
export interface CommandUiState {
  paletteOpen: boolean;
  shortcutsOpen: boolean;
}

export const commandUiStore = createStore<CommandUiState>(() => ({
  paletteOpen: false,
  shortcutsOpen: false,
}));

export function setCommandPaletteOpen(open: boolean): void {
  commandUiStore.setState({
    paletteOpen: open,
    // Only one overlay at a time.
    ...(open ? { shortcutsOpen: false } : {}),
  });
}

export function toggleCommandPalette(): void {
  setCommandPaletteOpen(!commandUiStore.getState().paletteOpen);
}

export function setShortcutsDialogOpen(open: boolean): void {
  commandUiStore.setState({
    shortcutsOpen: open,
    ...(open ? { paletteOpen: false } : {}),
  });
}
