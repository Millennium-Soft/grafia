import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
} from '@angular/core';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Filter,
  HardDriveDownload,
  IconNode,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Music,
  Palette,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Shuffle,
  SkipForward,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
  createElement,
} from 'lucide';

const ICON_MAP = {
  LayoutDashboard,
  Building2,
  BookOpen,
  Trophy,
  Users,
  Play,
  BarChart3,
  HardDriveDownload,
  Settings,
  Plus,
  Pencil,
  Trash2,
  Search,
  Filter,
  Upload,
  Download,
  Check,
  X,
  SkipForward,
  Clock,
  Volume2,
  VolumeX,
  Music,
  Maximize2,
  Minimize2,
  Sparkles,
  AlertTriangle,
  Copy,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  LogOut,
  LogIn,
  Menu,
  ChevronRight,
  Award,
  Palette,
  Layers,
  Shuffle,
  RotateCcw,
  Pause,
} as const satisfies Record<string, IconNode>;

export type GrafiaIconName = keyof typeof ICON_MAP;

@Component({
  selector: 'app-icon',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grafia-icon',
    'aria-hidden': 'true',
  },
})
export class GrafiaIconComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly name = input.required<GrafiaIconName>();
  readonly size = input<number>(18);
  readonly strokeWidth = input<number>(2);

  constructor() {
    effect(() => {
      const iconNode = ICON_MAP[this.name()];
      const el = this.host.nativeElement;
      el.innerHTML = '';
      if (!iconNode) return;
      const svg = createElement(iconNode, {
        width: this.size(),
        height: this.size(),
        'stroke-width': this.strokeWidth(),
      });
      el.appendChild(svg);
    });
  }
}
