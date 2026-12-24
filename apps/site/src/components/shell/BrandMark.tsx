import { cn } from "@/components/ui/cn";

export interface BrandMarkProps {
  readonly className?: string | undefined;
}

/**
 * 铸铁竞赛红几何深蹲架立柱站标（64x64 工程等比矢量，含双立柱、顶横梁与激光孔阵列）。
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      data-slot="brand-mark"
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground shadow-pill",
        className,
      )}
    >
      <svg viewBox="0 0 64 64" fill="none" className="size-full">
        {/* 顶横梁与双侧立柱外框（直角方管几何） */}
        <path
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 10H23V54H12V10ZM16 16H19V19H16V16ZM16 24H19V27H16V24ZM16 32H19V35H16V32ZM16 40H19V43H16V40ZM16 48H19V51H16V48Z"
        />
        <path
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M41 10H52V54H41V10ZM45 16H48V19H45V16ZM45 24H48V27H45V24ZM45 32H48V35H45V32ZM45 40H48V43H45V40ZM45 48H48V51H45V48Z"
        />
        {/* 顶部引体连接横梁 */}
        <rect x="23" y="13" width="18" height="5" fill="currentColor" />
        {/* 杠铃安全横杆与两端胶片示意 */}
        <rect x="7" y="31" width="50" height="3.5" fill="currentColor" />
        <rect x="8.5" y="26.5" width="2.5" height="12.5" fill="currentColor" />
        <rect x="53" y="26.5" width="2.5" height="12.5" fill="currentColor" />
      </svg>
    </span>
  );
}
