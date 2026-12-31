"use client";

import { useEffect, useState } from "react";

const SHOW_AFTER_PX = 900;

/** The mascot pops up when someone deep in the list scrolls back up, so it never covers rows while reading. */
export function FerretToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      setVisible(y < lastY && y > SHOW_AFTER_PX);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0 })}
      aria-label="回到顶部"
      title="回到顶部"
      aria-hidden={!visible}
      tabIndex={visible ? undefined : -1}
      className={`ferret-top fixed right-2 bottom-20 z-30 h-11 w-11 overflow-hidden rounded-full ${
        visible ? "" : "is-hidden"
      }`}
    >
      <img src="/logo.jpg" alt="" width={44} height={44} className="h-full w-full object-cover" />
    </button>
  );
}
