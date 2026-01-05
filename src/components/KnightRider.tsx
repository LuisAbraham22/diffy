import { useState, useEffect } from "react";
import { TextAttributes } from "@opentui/core";
import { useTheme } from "../theme";

interface KnightRiderProps {
  width?: number;
  speed?: number;
  headChar?: string;
  trailChar?: string;
  backgroundChar?: string;
  headColor?: string;
  trailColor?: string;
  backgroundColor?: string;
}

export function KnightRider({
  width = 10,
  speed = 100,
  headChar = "█",
  trailChar = "▒",
  backgroundChar = "░",
  headColor,
  trailColor,
  backgroundColor,
}: KnightRiderProps) {
  const { theme } = useTheme();
  const [pos, setPos] = useState(0);
  const [direction, setDirection] = useState(1);
  const resolvedHeadColor = headColor ?? theme.primary;
  const resolvedTrailColor = trailColor ?? theme.secondary;
  const resolvedBackgroundColor = backgroundColor ?? theme.border;

  useEffect(() => {
    const timer = setInterval(() => {
      setPos((prev) => {
        let next = prev + direction;
        if (next >= width - 1) {
          next = width - 1;
          setDirection(-1);
        } else if (next <= 0) {
          next = 0;
          setDirection(1);
        }
        return next;
      });
    }, speed);

    return () => clearInterval(timer);
  }, [width, speed, direction]);

  const renderBlocks = () => {
    const blocks = [];
    for (let i = 0; i < width; i++) {
      if (i === pos) {
        // The "head" of the scanner - bright
        blocks.push(
          <span key={i} fg={resolvedHeadColor} attributes={TextAttributes.BOLD}>
            {headChar}
          </span>
        );
      } else if (i === pos - direction || i === pos + direction) {
        // The "trail" - dimmed
        blocks.push(<span key={i} fg={resolvedTrailColor}>{trailChar}</span>);
      } else {
        // Background - very dim or empty
        blocks.push(<span key={i} fg={resolvedBackgroundColor}>{backgroundChar}</span>);
      }
    }
    return blocks;
  };

  return (
    <text>
      {renderBlocks()}
    </text>
  );
}
