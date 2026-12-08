import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { topics } from "../data/topics";
import { quiz } from "../data/quiz";
import { QuizQuestion } from "../data/types";
import { CodeBlock } from "./CodeBlock";
import { RichText } from "./RichText";
import { cn } from "../utils/cn";

export type Stats = Record<string, { correct: number; total: number }>;

/** Одна попытка прохождения теста — хранится в истории результатов */
export interface Attempt {
  t: number; // время завершения (ms)
  score: number;
  total: number;
  review: boolean; // режим «работа над ошибками»
  topics: Stats; // результат внутри попытки по каждой теме
}

const fmtDate = (t: number) =>
  new Date(t).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const pctOf = (a: { score: number; total: number }) => Math.round((a.score / Math.max(1, a.total)) * 100);
const pctColor = (p: number) => (p >= 80 ? "text-emerald-600" : p >= 50 ? "text-amber-600" : "text-rose-600");

interface Props {
  presetTopic: string | null;
  stats: Stats;
  setStats: (fn: (prev: Stats) => Stats) => void;
  wrong: string[];
  setWrong: (fn: (prev: string[]) => string[]) => void;
  history: Attempt[];
  setHistory: (fn: (prev: Attempt[]) => Attempt[]) => void;
  onGoStudy: (topicId: string) => void;
}

interface Prepared {
  q: QuizQuestion;
  order: number[]; // order[displayIndex] = originalIndex
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const prepare = (qs: QuizQuestion[]): Prepared[] =>
  shuffle(qs).map((q) => ({ q, order: shuffle(q.options.map((_, i) => i)) }));

const LETTERS = ["A", "Б", "В", "Г", "Д"];

export function Quiz({ presetTopic, stats, setStats, wrong, setWrong, history, setHistory, onGoStudy }: Props) {
  const [phase, setPhase] = useState<"setup" | "play" | "result">("setup");
  const [selTopics, setSelTopics] = useState<string[]>(presetTopic ? [presetTopic] : topics.map((t) => t.id));
  const [count, setCount] = useState<number>(presetTopic ? 0 : 20);
  const [session, setSession] = useState<Prepared[]>([]);
  const [cur, setCur] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [reviewMode, setReviewMode] = useState(false);
  const explainRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false); // защита от двойного «Завершить» (клик + Enter)

  const pool = useMemo(() => quiz.filter((q) => selTopics.includes(q.topic)), [selTopics]);
  const wrongQs = useMemo(() => quiz.filter((q) => wrong.includes(q.id)), [wrong]);

  const start = (qs: QuizQuestion[], review = false) => {
    if (!qs.length) return;
    setSession(prepare(qs));
    setAnswers(new Array(qs.length).fill(null));
    setCur(0);
    setReviewMode(review);
    finishedRef.current = false;
    setPhase("play");
    window.scrollTo({ top: 0 });
  };

  const startNormal = () => {
    const shuffled = shuffle(pool);
    start(count > 0 ? shuffled.slice(0, count) : shuffled);
  };

  const answer = useCallback(
    (displayIdx: number) => {
      if (answers[cur] !== null || !session[cur]) return;
      const { q, order } = session[cur];
      const ok = order[displayIdx] === q.correct;
      setAnswers((a) => a.map((x, i) => (i === cur ? displayIdx : x)));
      setWrong((w) => (ok ? w.filter((id) => id !== q.id) : w.includes(q.id) ? w : [...w, q.id]));
    },
    [answers, cur, session, setWrong]
  );

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const delta: Stats = {};
    let scoreNow = 0;
    session.forEach((s, i) => {
      const a = answers[i];
      const ok = a !== null && s.order[a] === s.q.correct;
      if (ok) scoreNow += 1;
      const d = (delta[s.q.topic] ??= { correct: 0, total: 0 });
      d.total += 1;
      if (ok) d.correct += 1;
    });
    setStats((prev) => {
      const n = { ...prev };
      for (const [k, v] of Object.entries(delta)) {
        const p = n[k] ?? { correct: 0, total: 0 };
        n[k] = { correct: p.correct + v.correct, total: p.total + v.total };
      }
      return n;
    });
    // каждая попытка попадает в историю, поэтому новый результат всегда виден
    setHistory((h) => [{ t: Date.now(), score: scoreNow, total: session.length, review: reviewMode, topics: delta }, ...h].slice(0, 30));
    setPhase("result");
    window.scrollTo({ top: 0 });
  };

  const next = useCallback(() => {
    if (cur + 1 < session.length) setCur(cur + 1);
    else finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, session, answers]);

  useEffect(() => {
    if (phase !== "play") return;
    const h = (e: KeyboardEvent) => {
      if (e.key >= "1" && e.key <= "9") answer(Number(e.key) - 1);
      if ((e.key === "Enter" || e.key === "ArrowRight") && answers[cur] !== null) next();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [phase, answer, next, answers, cur]);

  // новый вопрос — всегда с начала страницы (на телефоне вопрос с кодом бывает выше экрана)
  useEffect(() => {
    if (phase === "play") window.scrollTo({ top: 0 });
  }, [cur, phase]);

  // после ответа плавно подводим пояснение в зону видимости
  const isAnswered = answers[cur] !== null && answers[cur] !== undefined;
  useEffect(() => {
    if (phase === "play" && isAnswered) {
      requestAnimationFrame(() => explainRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  }, [isAnswered, phase, cur]);

  /* ────────── SETUP ────────── */
  if (phase === "setup") {
    const allSelected = selTopics.length === topics.length;
    const toggle = (id: string) => setSelTopics((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    const totalAnswered = Object.values(stats).reduce((a, s) => a + s.total, 0);
    const totalCorrect = Object.values(stats).reduce((a, s) => a + s.correct, 0);
    return (
      <div className="px-safe pb-safe mx-auto max-w-4xl py-4 sm:py-6">
        <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 p-5 text-white shadow-lg sm:rounded-3xl sm:p-8">
          <h1 className="text-2xl font-bold sm:text-3xl">Тесты по C++</h1>
          <p className="mt-2 max-w-xl text-white/90">
            {quiz.length} вопросов по всем темам курса. Выберите темы, количество вопросов — и вперёд. После каждого ответа вы увидите пояснение.
          </p>
          {totalAnswered > 0 && (
            <p className="mt-3 inline-block rounded-lg bg-white/15 px-3 py-1 text-sm">
              Всего ответов: {totalAnswered} · верных: {Math.round((totalCorrect / totalAnswered) * 100)}%
            </p>
          )}
        </div>

        {history.length > 0 && <History history={history} />}

        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:mt-5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">1. Темы</h2>
            <button onClick={() => setSelTopics(allSelected ? [] : topics.map((t) => t.id))} className="-my-2 -mr-2 min-h-11 px-2 text-sm font-medium text-indigo-600 hover:underline active:underline">
              {allSelected ? "Снять всё" : "Выбрать всё"}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {topics.map((t) => {
              const on = selTopics.includes(t.id);
              const n = quiz.filter((q) => q.topic === t.id).length;
              const st = stats[t.id];
              const acc = st ? Math.round((st.correct / st.total) * 100) : null;
              const lastA = history.find((h) => h.topics[t.id]);
              const last = lastA ? Math.round((lastA.topics[t.id].correct / lastA.topics[t.id].total) * 100) : null;
              return (
                <button
                  key={t.id}
                  onClick={() => toggle(t.id)}
                  className={cn(
                    "flex min-h-14 min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                    on ? "border-indigo-400 bg-indigo-50" : "border-slate-200 bg-white hover:bg-slate-50"
                  )}
                >
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs", on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300")}>{on && "✓"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800">{t.title}</span>
                    <span className="block text-xs text-slate-500">
                      {n} вопр.{last !== null && ` · последний раз ${last}%`}{acc !== null && ` · всего ${acc}%`}
                    </span>
                  </span>
                  {last !== null && (
                    <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-semibold", last >= 80 ? "bg-emerald-100 text-emerald-700" : last >= 50 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700")}>
                      {last}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <h2 className="mt-6 font-semibold text-slate-900">2. Количество вопросов</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[10, 20, 30, 0].map((n) => (
              <button
                key={n}
                onClick={() => setCount(n)}
                className={cn("min-h-11 min-w-14 rounded-xl border px-4 py-2 text-sm font-medium transition", count === n ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 text-slate-700 hover:bg-slate-50")}
              >
                {n === 0 ? `Все (${pool.length})` : n}
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-col items-stretch gap-3 min-[480px]:flex-row min-[480px]:items-center">
            <button
              disabled={!pool.length}
              onClick={startNormal}
              className="min-h-12 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow transition hover:bg-indigo-700 active:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Начать тест →
            </button>
            <span className="text-sm text-slate-500">В выборке доступно вопросов: {pool.length}</span>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:mt-5 sm:flex-row sm:items-center sm:p-5">
          <div>
            <h2 className="font-semibold text-rose-900">Работа над ошибками</h2>
            <p className="text-sm text-rose-800/80">
              {wrongQs.length ? `Вопросов, на которые вы отвечали неверно: ${wrongQs.length}. Правильный ответ убирает вопрос из списка.` : "Пока ошибок нет — отвечайте на вопросы, и неверные попадут сюда."}
            </p>
          </div>
          <button
            disabled={!wrongQs.length}
            onClick={() => start(wrongQs, true)}
            className="min-h-11 shrink-0 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 active:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Повторить ошибки
          </button>
        </div>
      </div>
    );
  }

  /* ────────── PLAY ────────── */
  if (phase === "play" && session[cur]) {
    const { q, order } = session[cur];
    const sel = answers[cur];
    const answered = sel !== null;
    const topic = topics.find((t) => t.id === q.topic)!;
    const correctDisplay = order.indexOf(q.correct);
    const isCorrect = answered && sel === correctDisplay;
    const pct = (cur / session.length) * 100;

    return (
      <div className="px-safe mx-auto max-w-3xl py-4 sm:py-6">
        <div className="mb-3 flex items-center justify-between gap-2 text-sm text-slate-600 sm:mb-4">
          <button
            onClick={() => {
              if (confirm("Прервать тест? Результаты не сохранятся.")) setPhase("setup");
            }}
            className="-ml-2 min-h-11 shrink-0 rounded-lg px-3 hover:bg-slate-100 active:bg-slate-100"
          >
            ← Выйти
          </button>
          <span className="text-right font-medium">
            Вопрос {cur + 1} из {session.length}
            {reviewMode && " · работа над ошибками"}
          </span>
        </div>
        <div className="mb-5 h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all" style={{ width: `${pct}%` }} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-7">
          <span className={cn("inline-block rounded-full bg-gradient-to-r px-3 py-1 text-xs font-semibold text-white", topic.color)}>{topic.title}</span>
          <h2 className="mt-3 text-lg font-semibold leading-snug text-slate-900 [overflow-wrap:anywhere] sm:text-xl">{q.text}</h2>
          {q.code && <CodeBlock code={q.code} />}

          <div className="mt-4 space-y-2.5">
            {order.map((orig, di) => {
              const isSel = sel === di;
              const isRight = di === correctDisplay;
              return (
                <button
                  key={di}
                  disabled={answered}
                  onClick={() => answer(di)}
                  className={cn(
                    "flex min-h-14 w-full items-start gap-3 rounded-xl border-2 px-3 py-3 text-left transition sm:px-4",
                    !answered && "border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/60 active:border-indigo-300 active:bg-indigo-50",
                    answered && isRight && "border-emerald-500 bg-emerald-50",
                    answered && isSel && !isRight && "border-rose-500 bg-rose-50",
                    answered && !isSel && !isRight && "border-slate-100 opacity-60"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold",
                      !answered && "bg-slate-100 text-slate-600",
                      answered && isRight && "bg-emerald-500 text-white",
                      answered && isSel && !isRight && "bg-rose-500 text-white",
                      answered && !isSel && !isRight && "bg-slate-100 text-slate-400"
                    )}
                  >
                    {answered && isRight ? "✓" : answered && isSel ? "✕" : LETTERS[di]}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5 font-mono text-[14px] leading-snug text-slate-800 [overflow-wrap:anywhere] sm:text-[15px]">
                    <OptionText text={q.options[orig]} />
                  </span>
                </button>
              );
            })}
          </div>

          {answered && (
            <div ref={explainRef} className={cn("mt-5 scroll-mb-28 rounded-xl border p-4", isCorrect ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50")}>
              <p className={cn("font-semibold", isCorrect ? "text-emerald-800" : "text-rose-800")}>{isCorrect ? "Верно! 🎉" : "Неверно"}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                <RichText text={q.explanation} />
              </p>
              {!isCorrect && (
                <button onClick={() => onGoStudy(q.topic)} className="mt-1 min-h-11 text-left text-sm font-medium text-indigo-600 hover:underline active:underline">
                  Повторить тему «{topic.title}» →
                </button>
              )}
            </div>
          )}

          <div className="sticky bottom-0 z-20 -mx-4 mt-5 flex items-center justify-between border-t border-slate-100 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <span className="hidden text-xs text-slate-400 sm:block">Клавиши: 1–4 — выбор ответа, Enter — дальше</span>
            <button
              disabled={!answered}
              onClick={next}
              className="min-h-12 w-full rounded-xl bg-indigo-600 px-6 py-2.5 font-semibold text-white transition hover:bg-indigo-700 active:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-30 sm:ml-auto sm:min-h-11 sm:w-auto"
            >
              {cur + 1 === session.length ? "Завершить" : "Далее →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ────────── RESULT ────────── */
  const results = session.map((s, i) => {
    const a = answers[i];
    return { ...s, a, ok: a !== null && s.order[a] === s.q.correct };
  });
  const score = results.filter((r) => r.ok).length;
  const pct = Math.round((score / Math.max(1, results.length)) * 100);
  const bad = results.filter((r) => !r.ok);
  const verdict = pct >= 90 ? "Отлично! Вы готовы к билетам 🏆" : pct >= 70 ? "Хороший результат 👍" : pct >= 50 ? "Неплохо, но стоит повторить материал 📖" : "Нужно подтянуть тему — загляните в раздел «Подготовка» 💪";

  return (
    <div className="px-safe pb-safe mx-auto max-w-3xl py-4 sm:py-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm sm:rounded-3xl sm:p-8">
        <div
          className={cn(
            "mx-auto flex h-32 w-32 items-center justify-center rounded-full border-8 text-3xl font-bold",
            pct >= 70 ? "border-emerald-400 text-emerald-600" : pct >= 50 ? "border-amber-400 text-amber-600" : "border-rose-400 text-rose-600"
          )}
        >
          {pct}%
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          {score} из {results.length}
        </h1>
        <p className="mt-1 text-slate-600">{verdict}</p>
        {history[1] && (
          <p className="mt-2 text-sm text-slate-500">
            Прошлая попытка: {pctOf(history[1])}%{" "}
            <span className={cn("font-semibold", pct - pctOf(history[1]) >= 0 ? "text-emerald-600" : "text-rose-600")}>
              ({pct - pctOf(history[1]) >= 0 ? "+" : ""}
              {pct - pctOf(history[1])}%)
            </span>
          </p>
        )}
        <p className="mt-1 text-xs text-emerald-600">✓ Результат сохранён</p>
        <div className="mt-6 flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:flex-wrap min-[480px]:justify-center sm:gap-3">
          <button onClick={() => (reviewMode ? start(wrongQs, true) : startNormal())} disabled={reviewMode && !wrongQs.length} className="min-h-11 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700 active:bg-indigo-700 disabled:opacity-40">
            Пройти ещё раз
          </button>
          {bad.length > 0 && (
            <button onClick={() => start(bad.map((b) => b.q), true)} className="min-h-11 rounded-xl bg-rose-600 px-5 py-2.5 font-semibold text-white hover:bg-rose-700 active:bg-rose-700">
              Повторить ошибки ({bad.length})
            </button>
          )}
          <button onClick={() => setPhase("setup")} className="min-h-11 rounded-xl border border-slate-200 px-5 py-2.5 font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-50">
            К выбору тем
          </button>
        </div>
      </div>

      {bad.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Разбор ошибок</h2>
          <div className="space-y-3">
            {bad.map((r) => (
              <div key={r.q.id} className="rounded-2xl border border-rose-200 bg-white p-4 shadow-sm [overflow-wrap:anywhere]">
                <p className="font-medium text-slate-900">{r.q.text}</p>
                {r.q.code && <CodeBlock code={r.q.code} />}
                <p className="mt-2 text-sm">
                  <span className="text-rose-600">Ваш ответ: </span>
                  <span className="font-mono">{r.a === null ? "—" : r.q.options[r.order[r.a]]}</span>
                </p>
                <p className="text-sm">
                  <span className="text-emerald-600">Правильно: </span>
                  <span className="font-mono">{r.q.options[r.q.correct]}</span>
                </p>
                <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
                  <RichText text={r.q.explanation} />
                </p>
                <button onClick={() => onGoStudy(r.q.topic)} className="mt-1 min-h-11 text-left text-sm font-medium text-indigo-600 hover:underline active:underline">
                  К теме «{topics.find((t) => t.id === r.q.topic)?.title}» →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function History({ history }: { history: Attempt[] }) {
  const last = history[0];
  const prev = history[1];
  const best = Math.max(...history.map(pctOf));
  const lp = pctOf(last);
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:mt-5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Мои результаты</h2>
        <span className="text-xs text-slate-500">Лучший: {best}% · попыток: {history.length}</span>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <div className={cn("text-3xl font-bold", pctColor(lp))}>{lp}%</div>
        <div className="min-w-0 text-sm text-slate-600">
          <p>
            Последняя попытка: {last.score} из {last.total}
            {last.review && " · ошибки"}
          </p>
          <p className="text-xs text-slate-400">
            {fmtDate(last.t)}
            {prev && ` · ${lp - pctOf(prev) >= 0 ? "+" : ""}${lp - pctOf(prev)}% к предыдущей`}
          </p>
        </div>
      </div>
      {history.length > 1 && (
        <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-sm">
          {history.slice(1, 6).map((a) => (
            <li key={a.t} className="flex items-center justify-between gap-3 py-2">
              <span className="text-slate-500">{fmtDate(a.t)}</span>
              <span className="text-slate-600">
                {a.score} из {a.total}
              </span>
              <span className={cn("w-12 text-right font-semibold", pctColor(pctOf(a)))}>{pctOf(a)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OptionText({ text }: { text: string }) {
  return <>{text}</>;
}
