"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import { allNavItems, isNavItemActive } from "@/lib/nav";
import { SITE_NAME } from "@/lib/site";
import { setCommandPaletteOpen } from "@/stores/command-ui-store";
import { NavIcon } from "./nav-icons";
import { ThemeToggle } from "./theme-toggle";

function NavLinks({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const all = allNavItems();
  const desktopItems = all.filter((item) =>
    ["/", "/palette", "/palettes", "/explore", "/contrast", "/image"].includes(
      item.href,
    ),
  );
  const items = mobile ? all : desktopItems;

  return (
    <nav
      aria-label={mobile ? "Mobile navigation" : "Primary navigation"}
      className={cn(
        mobile ? "flex flex-col gap-1 py-2" : "hidden items-center gap-1 md:flex",
      )}
    >
      {items.map((item) => {
        const active = isNavItemActive(item.href, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors md:min-h-9",
              active
                ? "bg-raised text-fg"
                : "text-muted hover:bg-hover hover:text-fg",
            )}
          >
            <NavIcon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="border-line bg-surface/95 sticky top-0 z-40 border-b backdrop-blur-xs">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-fg flex min-h-11 items-center gap-2 text-base font-semibold tracking-tight md:min-h-9"
          >
            <span>{SITE_NAME}</span>
          </Link>
          <Suspense fallback={null}>
            <NavLinks />
          </Suspense>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCommandPaletteOpen(true)}
            className="text-muted hidden gap-2 sm:inline-flex"
          >
            <Search aria-hidden="true" className="size-3.5" />
            <span>Commands</span>
            <Kbd aria-hidden="true">Ctrl K</Kbd>
          </Button>
          <IconButton
            label="Open command palette"
            onClick={() => setCommandPaletteOpen(true)}
            className="sm:hidden"
          >
            <Search aria-hidden="true" className="size-4" />
          </IconButton>

          <ThemeToggle />

          <IconButton
            label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="md:hidden"
          >
            {mobileOpen ? (
              <X aria-hidden="true" className="size-4" />
            ) : (
              <Menu aria-hidden="true" className="size-4" />
            )}
          </IconButton>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-line bg-surface border-t px-4 pb-3 md:hidden">
          <Suspense fallback={null}>
            <NavLinks mobile onNavigate={() => setMobileOpen(false)} />
          </Suspense>
        </div>
      ) : null}
    </header>
  );
}
