import { useEffect, useState } from "react";
import { useTheme } from "../theme";

interface OpenCodeSpinnerProps {
  width?: number;
  intervalMs?: number;
  holdStart?: number;
  holdEnd?: number;
}

interface ScannerState {
  activePosition: number;
  isHolding: boolean;
  holdProgress: number;
  holdTotal: number;
  movementProgress: number;
  movementTotal: number;
  isMovingForward: boolean;
}

function getScannerState(
  frameIndex: number,
  totalChars: number,
  holdStart: number,
  holdEnd: number
): ScannerState {
  const forwardFrames = totalChars;
  const holdEndFrames = holdEnd;
  const backwardFrames = totalChars - 1;

  if (frameIndex < forwardFrames) {
    return {
      activePosition: frameIndex,
      isHolding: false,
      holdProgress: 0,
      holdTotal: 0,
      movementProgress: frameIndex,
      movementTotal: forwardFrames,
      isMovingForward: true,
    };
  }

  if (frameIndex < forwardFrames + holdEndFrames) {
    return {
      activePosition: totalChars - 1,
      isHolding: true,
      holdProgress: frameIndex - forwardFrames,
      holdTotal: holdEndFrames,
      movementProgress: 0,
      movementTotal: 0,
      isMovingForward: true,
    };
  }

  if (frameIndex < forwardFrames + holdEndFrames + backwardFrames) {
    const backwardIndex = frameIndex - forwardFrames - holdEndFrames;
    return {
      activePosition: totalChars - 2 - backwardIndex,
      isHolding: false,
      holdProgress: 0,
      holdTotal: 0,
      movementProgress: backwardIndex,
      movementTotal: backwardFrames,
      isMovingForward: false,
    };
  }

  return {
    activePosition: 0,
    isHolding: true,
    holdProgress: frameIndex - forwardFrames - holdEndFrames - backwardFrames,
    holdTotal: holdStart,
    movementProgress: 0,
    movementTotal: 0,
    isMovingForward: false,
  };
}

function calculateColorIndex(
  frameIndex: number,
  charIndex: number,
  totalChars: number,
  trailLength: number,
  holdStart: number,
  holdEnd: number,
  state?: ScannerState
): number {
  const currentState = state ?? getScannerState(frameIndex, totalChars, holdStart, holdEnd);
  const { activePosition, isHolding, holdProgress, isMovingForward } = currentState;

  const directionalDistance = isMovingForward
    ? activePosition - charIndex
    : charIndex - activePosition;

  if (isHolding) {
    return directionalDistance + holdProgress;
  }

  if (directionalDistance > 0 && directionalDistance < trailLength) {
    return directionalDistance;
  }

  if (directionalDistance === 0) {
    return 0;
  }

  return -1;
}

export function OpenCodeSpinner({
  width = 8,
  intervalMs = 40,
  holdStart = 30,
  holdEnd = 9,
}: OpenCodeSpinnerProps) {
  const { theme } = useTheme();
  const totalChars = Math.max(width, 1);
  const totalFrames = totalChars + holdEnd + (totalChars - 1) + holdStart;
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % totalFrames);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs, totalFrames]);

  const trailColors = [
    theme.primary,
    theme.primary,
    theme.secondary,
    theme.textMuted,
    theme.textDim,
  ];
  const trailLength = Math.min(trailColors.length, totalChars);
  const state = getScannerState(frameIndex, totalChars, holdStart, holdEnd);

  return (
    <box flexDirection="row">
      {Array.from({ length: totalChars }).map((_, idx) => {
        const colorIndex = calculateColorIndex(
          frameIndex,
          idx,
          totalChars,
          trailLength,
          holdStart,
          holdEnd,
          state
        );
        const color =
          colorIndex === -1
            ? theme.textDim
            : trailColors[Math.min(colorIndex, trailColors.length - 1)];
        const char = colorIndex === -1 ? "⬝" : "■";

        return (
          <text key={idx} fg={color}>
            {char}
          </text>
        );
      })}
    </box>
  );
}
