import { useState } from "react";
import { Study } from "./components/Study";
import { Quiz, Stats, Attempt } from "./components/Quiz";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { cn } from "./utils/cn";

type View = "study" | "quiz";

export default function App() {
  const [view, setView] = useState<View>("study");
  const [topicId, setTopicId] = useState("types");
  const [quizPreset, setQuizPreset] = useState<string | null>(null);
  const [quizKey, setQuizKey] = useState(0);

  const [done, setDone] = useLocalStorage<string[]>("cpp-done", []);
  const [stats, setStats] = useLocalStorage<Stats>("cpp-stats", {});
  const [wrong, setWrong] = useLocalStorage<string[]>("cpp-wrong", []);
  const [history, setHistory] = useLocalStorage<Attempt[]>("cpp-history", []);

  const goQuiz = (topic: string | null) => {
    setQuizPreset(topic);
    setQuizKey((k) => k + 1);
    setView("quiz");
    window.scrollTo({ top: 0 });
  };
  const goStudy = (topic: string) => {
    setTopicId(topic);
    setView("study");
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="pt-safe sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="px-safe mx-auto flex max-w-7xl items-center justify-between gap-2 py-2 sm:gap-3 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 font-mono text-sm font-bold text-white shadow-md shadow-indigo-200">C++</div>
            <div className="min-w-0 leading-tight max-[339px]:hidden">
              <p className="truncate font-bold text-slate-900 max-[380px]:text-sm">C++ Билеты</p>
              <p className="hidden text-xs text-slate-500 sm:block">1 курс · 1 семестр — подготовка и тесты</p>
            </div>
          </div>
          <nav className="flex shrink-0 rounded-xl bg-slate-100 p-1">
            {(
              [
                ["study", "📚", "Подготовка"],
                ["quiz", "✅", "Тесты"],
              ] as [View, string, string][]
            ).map(([v, icon, label]) => (
              <button
                key={v}
                onClick={() => (v === "quiz" ? goQuiz(null) : setView("study"))}
                className={cn(
                  "min-h-11 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium transition min-[380px]:px-3 min-[380px]:text-sm sm:px-4",
                  view === v ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <span className="hidden min-[420px]:inline">{icon} </span>
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {view === "study" ? (
        <Study topicId={topicId} setTopicId={setTopicId} done={done} setDone={setDone} onStartQuiz={goQuiz} />
      ) : (
        <Quiz key={quizKey} presetTopic={quizPreset} stats={stats} setStats={setStats} wrong={wrong} setWrong={setWrong} history={history} setHistory={setHistory} onGoStudy={goStudy} />
      )}

      <footer className="px-safe pb-safe py-8 text-center text-xs text-slate-400">Прогресс сохраняется в вашем браузере · Удачи на экзамене!</footer>
    </div>
  );
}
