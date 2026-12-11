"use client";

import { useState, useRef, useEffect } from "react";
import { HelpCircle } from "lucide-react";

interface InfoTooltipProps {
  label: string;
  content: string;
}

export function InfoTooltip({ label, content }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label={`More info about ${label}`}
        aria-expanded={open}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#1f6e7a] transition hover:bg-[#e3f0f2] focus:outline-none focus:ring-2 focus:ring-[#2b6b5c]/40"
      >
        <HelpCircle className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-xl border border-[#dcebe4] bg-[#1e292b] px-3.5 py-2.5 text-xs leading-relaxed text-[#faf7f2] shadow-lg"
        >
          <p className="font-medium text-[#b8dfd1]">{label}</p>
          <p className="mt-0.5 text-[#f3efe7]">{content}</p>
        </div>
      )}
    </div>
  );
}
