"use client";

import { FaCat } from "react-icons/fa6";
import { useCat } from "@/context/CatContext";

export default function CatToggle({ className = "" }: { className?: string }) {
  const { showCat, toggleCat } = useCat();

  return (
    <button
      type="button"
      onClick={toggleCat}
      aria-pressed={showCat}
      aria-label="cat"
      title={showCat ? "hide cat" : "show cat"}
      className={`${className} aria-pressed:text-sky-200`}
    >
      <FaCat aria-hidden="true" className="size-4" />
    </button>
  );
}
