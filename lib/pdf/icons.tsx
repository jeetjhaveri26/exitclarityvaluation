/**
 * Lucide icon SVG paths for @react-pdf/renderer.
 * Stroke props are applied to each child element individually
 * because react-pdf doesn't reliably cascade SVG presentation
 * attributes from parent <Svg> to children.
 */
import { Svg, Path, Circle, Rect, Line } from "@react-pdf/renderer";

interface PdfIconProps {
  size?: number;
  color?: string;
}

const stroke = (color: string) => ({
  stroke: color,
  fill: "none" as const,
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export function AlertTriangleIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" {...s} />
      <Path d="M12 9v4" {...s} />
      <Path d="M12 17h.01" {...s} />
    </Svg>
  );
}

export function ClockIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Circle cx="12" cy="12" r="10" {...s} />
      <Path d="M12 6v6l4 2" {...s} />
    </Svg>
  );
}

export function LightbulbIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" {...s} />
      <Path d="M9 18h6" {...s} />
      <Path d="M10 22h4" {...s} />
    </Svg>
  );
}

export function SparklesIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" {...s} />
      <Path d="M20 2v4" {...s} />
      <Path d="M22 4h-4" {...s} />
      <Circle cx="4" cy="20" r="2" {...s} />
    </Svg>
  );
}

export function MailIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Rect x="2" y="4" width="20" height="16" rx="2" {...s} />
      <Path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" {...s} />
    </Svg>
  );
}

export function CheckCircleIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Circle cx="12" cy="12" r="10" {...s} />
      <Path d="m9 12 2 2 4-4" {...s} />
    </Svg>
  );
}

export function TargetIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Circle cx="12" cy="12" r="10" {...s} />
      <Circle cx="12" cy="12" r="6" {...s} />
      <Circle cx="12" cy="12" r="2" {...s} />
    </Svg>
  );
}

export function TrendingUpIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="m22 7-8.5 8.5-5-5L2 17" {...s} />
      <Path d="M16 7h6v6" {...s} />
    </Svg>
  );
}

export function TrendingDownIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="m22 17-8.5-8.5-5 5L2 7" {...s} />
      <Path d="M16 17h6v-6" {...s} />
    </Svg>
  );
}

export function DollarSignIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Line x1="12" x2="12" y1="2" y2="22" {...s} />
      <Path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" {...s} />
    </Svg>
  );
}

export function ArrowRightIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="M5 12h14" {...s} />
      <Path d="m12 5 7 7-7 7" {...s} />
    </Svg>
  );
}

export function AlertCircleIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Circle cx="12" cy="12" r="10" {...s} />
      <Line x1="12" x2="12" y1="8" y2="12" {...s} />
      <Line x1="12" x2="12.01" y1="16" y2="16" {...s} />
    </Svg>
  );
}

export function UsersIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" {...s} />
      <Circle cx="9" cy="7" r="4" {...s} />
      <Path d="M22 21v-2a4 4 0 0 0-3-3.87" {...s} />
      <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...s} />
    </Svg>
  );
}

export function Building2Icon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" {...s} />
      <Path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" {...s} />
      <Path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" {...s} />
      <Path d="M10 6h4" {...s} />
      <Path d="M10 10h4" {...s} />
      <Path d="M10 14h4" {...s} />
      <Path d="M10 18h4" {...s} />
    </Svg>
  );
}

export function ScaleIcon({ size = 14, color = "#64748b" }: PdfIconProps) {
  const s = stroke(color);
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" {...s} />
      <Path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" {...s} />
      <Path d="M7 21h10" {...s} />
      <Path d="M12 3v18" {...s} />
      <Path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" {...s} />
    </Svg>
  );
}
