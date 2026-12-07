"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Sparkles, X } from "lucide-react";
import type { StoryBeat } from "@/lib/world/story";
import styles from "./world.module.css";

/**
 * Genshin-style cinematic interactive story dialogue bar + Chapter Banner overlay.
 * Never locks out the user permanently; supports Space/click to advance or instant skip.
 */
export function WorldStoryOverlay({
  beat,
  showDialogue,
  showBanner,
  onCloseDialogue
}: {
  beat: StoryBeat;
  showDialogue: boolean;
  showBanner: boolean;
  onCloseDialogue: () => void;
}) {
  const [lineIndex, setLineIndex] = useState(0);
  const [branchReply, setBranchReply] = useState<string | null>(null);

  const dialogue = beat.dialogue;
  const totalLines = dialogue?.lines.length ?? 0;
  const atLastLine = lineIndex >= totalLines - 1;

  useEffect(() => {
    if (!showDialogue || !dialogue) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        if (branchReply) {
          onCloseDialogue();
        } else if (!atLastLine) {
          setLineIndex(i => i + 1);
        } else if (!dialogue.choices?.length) {
          onCloseDialogue();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [atLastLine, branchReply, dialogue, onCloseDialogue, showDialogue]);

  return (
    <>
      {showBanner && (
        <div key={beat.id} className={styles.chapterBanner} aria-hidden="true">
          <small>{beat.chapterLabel}</small>
          <strong>《{beat.actTitle}》</strong>
        </div>
      )}

      {showDialogue && dialogue && (
        <section className={styles.storyBar} role="dialog" aria-label="剧情对话">
          <header className={styles.storyBarHead}>
            <div className={styles.storySpeaker}>
              <Sparkles size={14} />
              <strong>{dialogue.speaker}</strong>
              <span>{dialogue.role}</span>
            </div>
            <span className={styles.storyActTag}>{beat.chapterLabel} · {beat.actTitle}</span>
            <button type="button" className={styles.iconChip} aria-label="跳过剧情对话" onClick={onCloseDialogue}>
              <X size={14} />
            </button>
          </header>

          <p className={styles.storyLine}>
            {branchReply ?? dialogue.lines[Math.min(lineIndex, totalLines - 1)]}
          </p>

          <div className={styles.storyFooter}>
            {branchReply ? (
              <button type="button" className={styles.storyNextBtn} onClick={onCloseDialogue}>
                <span>继续探索</span>
                <ChevronRight size={14} />
              </button>
            ) : !atLastLine ? (
              <button type="button" className={styles.storyNextBtn} onClick={() => setLineIndex(i => i + 1)}>
                <span>继续（Space）</span>
                <ChevronRight size={14} />
              </button>
            ) : dialogue.choices?.length ? (
              <div className={styles.storyChoices}>
                {dialogue.choices.map(ch => (
                  <button key={ch.label} type="button" className={styles.storyChoiceBtn} onClick={() => setBranchReply(ch.reply)}>
                    {ch.label}
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" className={styles.storyNextBtn} onClick={onCloseDialogue}>
                <span>知道了</span>
                <ChevronRight size={14} />
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
