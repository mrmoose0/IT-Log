import {
  Cloud,
  Cpu,
  Database,
  Download,
  HardDrive,
  Headphones,
  Mail,
  Monitor,
  Network,
  RefreshCw,
  Server,
  Shield,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { CategoryIconName } from '../types';

export const ICON_OPTIONS: { name: CategoryIconName; label: string }[] = [
  { name: 'headphones', label: 'Supporto' },
  { name: 'download', label: 'Software' },
  { name: 'server', label: 'Server' },
  { name: 'refresh-cw', label: 'Aggiornamenti' },
  { name: 'network', label: 'Rete' },
  { name: 'shield', label: 'Sicurezza' },
  { name: 'monitor', label: 'Hardware' },
  { name: 'terminal', label: 'Script / CLI' },
  { name: 'database', label: 'Database' },
  { name: 'cloud', label: 'Cloud' },
  { name: 'cpu', label: 'Sistemi' },
  { name: 'hard-drive', label: 'Storage / Backup' },
  { name: 'mail', label: 'Posta / Collaboration' },
  { name: 'wrench', label: 'Manutenzione' },
];

export const COLOR_PALETTE = [
  '#4f46e5', // Indigo
  '#0ea5e9', // Sky
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ef4444', // Red
  '#ec4899', // Pink
  '#14b8a6', // Teal
  '#f97316', // Orange
  '#64748b', // Slate
];

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: CategoryIconName;
  className?: string;
}) {
  switch (name) {
    case 'headphones':
      return <Headphones className={className} />;
    case 'download':
      return <Download className={className} />;
    case 'server':
      return <Server className={className} />;
    case 'refresh-cw':
      return <RefreshCw className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'monitor':
      return <Monitor className={className} />;
    case 'terminal':
      return <Terminal className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'mail':
      return <Mail className={className} />;
    case 'hard-drive':
      return <HardDrive className={className} />;
    case 'wrench':
    default:
      return <Wrench className={className} />;
  }
}
