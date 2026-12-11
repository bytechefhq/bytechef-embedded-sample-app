"use client";

import { twMerge } from "tailwind-merge";

export type AgentModeType = "bytechef" | "local";

const MODES: { label: string; mode: AgentModeType }[] = [
  { label: "Agent in ByteChef", mode: "bytechef" },
  { label: "Agent in this app", mode: "local" },
];

interface ModeTogglePropsI {
  mode: AgentModeType;
  onModeChange: (mode: AgentModeType) => void;
}

export function ModeToggle({ mode, onModeChange }: ModeTogglePropsI) {
  return (
    <div aria-label="Agent mode" className="inline-flex rounded-md border p-0.5" role="radiogroup">
      {MODES.map((modeOption) => (
        <button
          aria-checked={mode === modeOption.mode}
          className={twMerge(
            "rounded px-3 py-1.5 text-sm font-medium transition-colors",
            mode === modeOption.mode
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
          key={modeOption.mode}
          onClick={() => onModeChange(modeOption.mode)}
          role="radio"
          type="button"
        >
          {modeOption.label}
        </button>
      ))}
    </div>
  );
}
