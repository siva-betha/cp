import type { ComponentType } from "react";
import {
  Blend,
  Bookmark,
  Compass,
  Contrast,
  Download,
  Eye,
  Globe,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Library,
  Palette,
  Pipette,
  type LucideProps,
} from "lucide-react";
import type { NavIconName } from "@/lib/nav";

const ICONS: Record<NavIconName, ComponentType<LucideProps>> = {
  pipette: Pipette,
  palette: Palette,
  library: Library,
  compass: Compass,
  bookmark: Bookmark,
  image: ImageIcon,
  globe: Globe,
  contrast: Contrast,
  eye: Eye,
  layout: LayoutDashboard,
  layers: Layers,
  blend: Blend,
  download: Download,
  home: Home,
};

export function NavIcon({
  name,
  className = "size-4",
}: {
  name: NavIconName;
  className?: string;
}) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" className={className} />;
}
