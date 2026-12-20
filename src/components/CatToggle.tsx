"use client";
import { useCat } from "@/context/CatContext";

export default function CatToggle({ className = "" }: { className?: string }) {
  const { showCat, toggleCat } = useCat();

  return (
    <button
      type="button"
      onClick={toggleCat}
      aria-pressed={showCat}
      className={`${className} cursor-pointer`}
    >
      {showCat ? "hide cat" : "show cat"}
    </button>
  );
}
