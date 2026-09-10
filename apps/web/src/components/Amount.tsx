import { cn } from '@/lib/cn';

// 金額の書体・桁幅・符号色を全画面で揃える。
export function Amount({ value, className = '' }: { value: number; className?: string }) {
  return (
    <span
      className={cn(
        'font-amount tabular-nums',
        value < 0 ? 'text-primary' : value > 0 ? 'text-success' : 'text-foreground',
        className,
      )}
    >
      {value < 0 ? '−' : ''}¥{Math.abs(value).toLocaleString('ja-JP')}
    </span>
  );
}
