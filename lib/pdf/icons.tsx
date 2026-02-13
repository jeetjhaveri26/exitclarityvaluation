/**
 * Lucide icon SVG paths for @react-pdf/renderer.
 * Stroke props are applied to each child element individually
 * because react-pdf doesn't reliably cascade SVG presentation
 * attributes from parent <Svg> to children.
 */
import { Svg, Path, Circle, Rect } from "@react-pdf/renderer";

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
