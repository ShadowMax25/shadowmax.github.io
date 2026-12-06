import { useEffect, useMemo, useRef, useState } from "react";
import { topics } from "../data/topics";
import { quiz } from "../data/quiz";
import { Block } from "../data/types";
import { CodeBlock } from "./CodeBlock";
import { RichText } from "./RichText";
import { cn } from "../utils/cn";

interface Props {
  topicId: string;
  setTopicId: (id: string) => void;
  done: string[];
  setDone: (fn: (prev: string[]) => string[]) => void;
  onStartQuiz: (topicId: string) => void;
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case "p":
      return (
        <p className="my-2 leading-relaxed text-slate-700">
          <RichText text={b.text} />
        </p>
      );
    case "ul":
      return (
        <ul className="my-2 space-y-1.5">
          {b.items.map((it, i) => (
            <li key={i} className="flex gap-2.5 leading-relaxed text-slate-700">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <span>
                <RichText text={it} />
              </span>
            </li>
          ))}
        </ul>
      );
    case "code":
      return <CodeBlock code={b.code} title={b.title} />;
    case "table":
      return (
        <div className="scroll-x my-3 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[420px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-slate-50">
                {b.head.map((h, i) => (
                  <th key={i} className="border-b border-slate-200 px-3 py-2 font-semibold text-slate-600">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className="odd:bg-white even:bg-slate-50/50">
                  {r.map((c, j) => (
                    <td key={j} className="border-t border-slate-100 px-3 py-2 align-top text-slate-700">
                      <RichText text={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "note":
      return (
        <div
          className={cn(
            "my-3 flex gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed",
            b.kind === "tip" ? "border-sky-200 bg-sky-50 text-sky-900" : "border-amber-200 bg-amber-50 text-amber-900"
          )}
        >
          <span className="text-lg leading-none">{b.kind === "tip" ? "💡" : "⚠️"}</span>
          <div>
            <RichText text={b.text} />
          </div>
        </div>
      );
  }
}

export function Study({ topicId, setTopicId, done, setDone, onStartQuiz }: Props) {
  const topic = topics.find((t) => t.id === topicId) ?? topics[0];
  const [open, setOpen] = useState<string[]>([]);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(topic.sections.length ? [topic.sections[0].id] : []);
    window.scrollTo({ top: 0 });
    // на телефоне лента тем скроллится вбок — подводим активную тему в центр
    const el = navRef.current?.querySelector<HTMLElement>("[data-active='true']");
    const nav = navRef.current;
    if (el && nav && nav.scrollWidth > nav.clientWidth) {
      const r = el.getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      nav.scrollTo({ left: nav.scrollLeft + (r.left - n.left) - (n.width - r.width) / 2, behavior: "smooth" });
    }
  }, [topic.id]);

  const progress = useMemo(
    () =>
      Object.fromEntries(
        topics.map((t) => [t.id, t.sections.filter((s) => done.includes(s.id)).length / t.sections.length])
      ) as Record<string, number>,
    [done]
  );
  const totalSections = topics.reduce((a, t) => a + t.sections.length, 0);
  const totalPct = Math.round((done.length / totalSections) * 100);

  const toggleOpen = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const toggleDone = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const allOpen = open.length === topic.sections.length;
  const qCount = quiz.filter((q) => q.topic === topic.id).length;
  const idx = topics.findIndex((t) => t.id === topic.id);
  const prev = topics[idx - 1];
  const next = topics[idx + 1];

  return (
    <div className="px-safe mx-auto grid max-w-7xl grid-cols-1 gap-4 py-4 sm:gap-6 sm:py-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Sidebar */}
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">Общий прогресс</span>
            <span className="font-semibold text-indigo-600">{totalPct}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all" style={{ width: `${totalPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Изучено вопросов: {done.length} из {totalSections}
          </p>
        </div>

        <nav ref={navRef} aria-label="Темы" className="scroll-x -mx-4 flex scroll-px-4 snap-x snap-proximity gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:snap-none lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
          {topics.map((t) => {
            const active = t.id === topic.id;
            const pct = Math.round(progress[t.id] * 100);
            return (
              <button
                key={t.id}
                data-active={active}
                aria-current={active ? "true" : undefined}
                onClick={() => setTopicId(t.id)}
                className={cn(
                  "group flex min-h-14 shrink-0 snap-start items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition lg:w-full",
                  active ? "border-indigo-300 bg-indigo-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                )}
              >
                <span className={cn("flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-mono text-xs font-bold text-white", t.color)}>{t.badge}</span>
                <span className="min-w-0 flex-1">
                  <span className="block whitespace-nowrap text-sm font-medium text-slate-800 lg:whitespace-normal">
                    {t.num}. {t.title}
                  </span>
                  <span className="mt-1 block h-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                  </span>
                </span>
                {pct === 100 && <span className="text-emerald-500">✓</span>}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Content */}
      <main className="min-w-0">
        <header className={cn("relative overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-lg sm:rounded-3xl sm:p-8", topic.color)}>
          <div className="pointer-events-none absolute -right-6 -top-10 select-none font-mono text-[9rem] font-black leading-none text-white/10">{topic.badge}</div>
          <p className="text-sm font-medium text-white/80">Тема {topic.num}</p>
          <h1 className="mt-1 text-2xl font-bold [overflow-wrap:anywhere] sm:text-3xl">{topic.title}</h1>
          <p className="mt-2 max-w-xl text-white/90">{topic.summary}</p>
          <div className="mt-5 flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:flex-wrap sm:gap-3">
            <button
              onClick={() => onStartQuiz(topic.id)}
              className="min-h-11 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow transition hover:bg-slate-100 active:bg-slate-100"
            >
              Пройти тест по теме ({qCount})
            </button>
            <button
              onClick={() => setOpen(allOpen ? [] : topic.sections.map((s) => s.id))}
              className="min-h-11 rounded-xl border border-white/40 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur transition hover:bg-white/20 active:bg-white/20"
            >
              {allOpen ? "Свернуть всё" : "Развернуть всё"}
            </button>
          </div>
        </header>

        <div className="mt-5 space-y-3">
          {topic.sections.map((s, i) => {
            const isOpen = open.includes(s.id);
            const isDone = done.includes(s.id);
            return (
              <section key={s.id} className={cn("rounded-2xl border bg-white shadow-sm transition", isDone ? "border-emerald-200" : "border-slate-200")}>
                <button onClick={() => toggleOpen(s.id)} aria-expanded={isOpen} className="flex min-h-14 w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5 sm:py-4">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                      isDone ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {isDone ? "✓" : i + 1}
                  </span>
                  <h2 className="flex-1 text-base font-semibold text-slate-900 sm:text-lg">{s.title}</h2>
                  <svg className={cn("h-5 w-5 shrink-0 text-slate-400 transition-transform", isOpen && "rotate-180")} viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                  </svg>
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 px-4 pb-5 pt-3 sm:px-5">
                    {s.blocks.map((b, j) => (
                      <BlockView key={j} b={b} />
                    ))}
                    <div className="mt-4 flex sm:justify-end">
                      <button
                        onClick={() => toggleDone(s.id)}
                        className={cn(
                          "min-h-11 w-full rounded-xl px-4 py-2 text-sm font-medium transition sm:w-auto",
                          isDone ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : "bg-indigo-600 text-white hover:bg-indigo-700"
                        )}
                      >
                        {isDone ? "✓ Изучено (снять отметку)" : "Отметить как изученное"}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <div className="pb-safe mt-6 flex items-stretch justify-between gap-2 sm:gap-3">
          {prev ? (
            <button onClick={() => setTopicId(prev.id)} className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 shadow-sm hover:bg-slate-50 active:bg-slate-50 sm:flex-none sm:px-4">
              ← {prev.title}
            </button>
          ) : (
            <span />
          )}
          {next && (
            <button onClick={() => setTopicId(next.id)} className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-right text-sm text-slate-700 shadow-sm hover:bg-slate-50 active:bg-slate-50 sm:flex-none sm:px-4">
              {next.title} →
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
