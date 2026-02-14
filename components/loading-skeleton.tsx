"use client";

import { useEffect, useState, useRef } from "react";

export type SkeletonVariant = "categories" | "deepDive" | "prep" | "dealStructure" | "memo";

interface SkeletonBlock {
  width: string | number;
  height: number;
  columns?: number;
  gap?: number;
  warm?: boolean; // slightly warm-tinted shimmer for recommendation-like blocks
}

interface LoadingSkeletonProps {
  message: string;
  subMessage: string;
  variant?: SkeletonVariant;
  blocks?: SkeletonBlock[];
  isLoading: boolean;
  duration?: number; // 0→90% duration in seconds, default 15
  children?: React.ReactNode;
}

const VARIANT_BLOCKS: Record<SkeletonVariant, SkeletonBlock[]> = {
  categories: [
    { width: "40%", height: 24 },
    { width: "100%", height: 140, columns: 3, gap: 12 },
    { width: "100%", height: 140, columns: 2, gap: 12 },
  ],
  deepDive: [
    { width: "100%", height: 80 },
    { width: "100%", height: 160, columns: 2, gap: 16 },
    { width: "100%", height: 120 },
    { width: "100%", height: 80, columns: 3, gap: 0 },
    { width: "100%", height: 50 },
    { width: "100%", height: 50 },
    { width: "100%", height: 50 },
  ],
  prep: [
    { width: "100%", height: 32 },
    { width: "100%", height: 90 },
    { width: "100%", height: 90 },
    { width: "100%", height: 90 },
    { width: "100%", height: 90 },
  ],
  dealStructure: [
    { width: "60%", height: 32, columns: 4, gap: 4 },
    { width: "100%", height: 100, columns: 3, gap: 0 },
    { width: "100%", height: 40 },
    { width: "100%", height: 60 },
    { width: "100%", height: 60 },
  ],
  memo: [
    { width: "100%", height: 80 },
    { width: "100%", height: 200, columns: 3, gap: 12 },
    { width: "100%", height: 120 },
    { width: "100%", height: 50 },
    { width: "100%", height: 50 },
    { width: "100%", height: 80, warm: true },
  ],
};

export function LoadingSkeleton({
  message,
  subMessage,
  variant,
  blocks: customBlocks,
  isLoading,
  duration = 15,
  children,
}: LoadingSkeletonProps) {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(true);
  const [showContent, setShowContent] = useState(false);
  const startTimeRef = useRef<number>(Date.now());
  const rafRef = useRef<number>(0);

  const resolvedBlocks = customBlocks || (variant ? VARIANT_BLOCKS[variant] : []);

  // Progress bar animation — ease-out from 0 to 90% over `duration` seconds
  useEffect(() => {
    if (!isLoading) return;
    startTimeRef.current = Date.now();

    const tick = () => {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      if (elapsed < duration) {
        // ease-out: fast start, slow finish → 0 to 90%
        const t = elapsed / duration;
        const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out
        setProgress(eased * 90);
      } else {
        // After duration: creep from 90% at 1% per 5 seconds
        const overTime = elapsed - duration;
        const creep = Math.min(overTime / 5, 8); // max +8% extra = 98%
        setProgress(90 + creep);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isLoading, duration]);

  // When loading finishes: snap to 100%, fade out, then show content
  useEffect(() => {
    if (!isLoading && visible) {
      setProgress(100);
      const fadeTimer = setTimeout(() => {
        setVisible(false);
        setTimeout(() => setShowContent(true), 50);
      }, 500); // 200ms snap + 300ms fade
      return () => clearTimeout(fadeTimer);
    }
  }, [isLoading]);

  if (!visible && showContent) {
    return (
      <div
        style={{
          animation: "ecSkeletonFadeIn 300ms ease both",
        }}
      >
        {children}
      </div>
    );
  }

  if (!visible && !showContent) {
    return null;
  }

  const isFadingOut = !isLoading;

  return (
    <>
      <style>{`
        @keyframes ecShimmer {
          0% { background-position: -400px 0; }
          100% { background-position: 400px 0; }
        }
        @keyframes ecSkeletonFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "calc(100vh - 120px)",
          padding: "0 2rem",
          opacity: isFadingOut ? 0 : 1,
          transition: "opacity 300ms ease",
        }}
      >
        <div style={{ width: "100%", maxWidth: 880, textAlign: "center" }}>
          {/* Loading message */}
          <div
            style={{
              fontSize: "1.125rem",
              fontWeight: 600,
              color: "#18181B",
              letterSpacing: "-0.02em",
            }}
          >
            {message}
          </div>

          {/* Sub-message */}
          <div
            style={{
              fontSize: "0.875rem",
              color: "#A1A1AA",
              marginTop: "0.25rem",
            }}
          >
            {subMessage}
          </div>

          {/* Progress bar */}
          <div
            style={{
              marginTop: "1.5rem",
              width: "100%",
              maxWidth: 400,
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            <div
              style={{
                height: 4,
                background: "#F4F4F3",
                borderRadius: 100,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  background: "#4D7C5B",
                  borderRadius: 100,
                  width: `${progress}%`,
                  transition: progress === 100 ? "width 200ms ease" : "none",
                }}
              />
            </div>
          </div>

          {/* Skeleton blocks */}
          {resolvedBlocks.length > 0 && (
            <div
              style={{
                marginTop: "2.5rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
                width: "100%",
              }}
            >
              {resolvedBlocks.map((block, i) => (
                <SkeletonBlockRow key={i} block={block} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function SkeletonBlockRow({ block }: { block: SkeletonBlock }) {
  const shimmerBg = block.warm
    ? "linear-gradient(90deg, #F5F0E8 0%, #ECDFC9 50%, #F5F0E8 100%)"
    : "linear-gradient(90deg, #F4F4F3 0%, #EAEAEA 50%, #F4F4F3 100%)";

  const baseStyle: React.CSSProperties = {
    background: shimmerBg,
    backgroundSize: "800px 100%",
    animation: "ecShimmer 1.5s infinite linear",
    borderRadius: block.columns ? 10 : 8,
    opacity: 0.6,
    height: block.height,
  };

  if (block.columns && block.columns > 1) {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${block.columns}, 1fr)`,
          gap: block.gap ?? 12,
          width: typeof block.width === "number" ? block.width : block.width,
        }}
      >
        {Array.from({ length: block.columns }).map((_, j) => (
          <div key={j} style={baseStyle} />
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        ...baseStyle,
        width: typeof block.width === "number" ? block.width : block.width,
        borderRadius: block.height <= 32 ? 6 : 8,
      }}
    />
  );
}
