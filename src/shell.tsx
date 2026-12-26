"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { routes } from "./routes";
import { refresh, useApp, stop } from "./store";
export default function Shell() {
  const path = usePathname(),
    [open, toggle] = useState(false);
  const { status, busy, privateMode } = useApp();
  useEffect(() => {
    void refresh();
    document.documentElement.dataset.theme = localStorage.theme || "auto";
  }, []);
  return (
    <>
      <aside>
        <strong>Web Local LLM</strong>
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          メニュー
        </button>
        <nav className={open ? "open" : ""}>
          {Object.entries(routes).map(([k, v]) => (
            <Link
              key={k}
              onClick={() => toggle(false)}
              aria-current={path.split("/")[1] === k ? "page" : undefined}
              href={"/" + k}
            >
              {v}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="notice" role="status">
        {privateMode && "シークレット · "}
        {status} {busy && <button onClick={stop}>停止</button>}
      </div>
    </>
  );
}
