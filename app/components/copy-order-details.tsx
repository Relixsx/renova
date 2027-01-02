"use client";

import { useState } from "react";
import styles from "./order-export-controls.module.css";

export function CopyOrderDetails({ summary }: { summary: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "select">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setStatus("copied");
    } catch {
      setStatus("select");
    }
  }

  return <span className={styles.copyDetails}>
    <button type="button" onClick={copy} className={styles.copyButton}>Copy order details</button>
    <span role="status" className={styles.copyStatus}>
      {status === "copied" ? "Copied" : status === "select" ? "Copy the selected text below." : ""}
    </span>
    {status === "select" && <textarea
      aria-label="Dispatch details"
      readOnly
      value={summary}
      rows={9}
      ref={(node) => { if (node) { node.focus(); node.select(); } }}
    />}
  </span>;
}
