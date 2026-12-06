import { useState } from "react";

const KEYWORDS = new Set(
  "if else for while do switch case default break continue return goto namespace using const static struct class public private void new delete true false nullptr auto sizeof typedef template typename unsigned signed include define".split(" ")
);
const TYPES = new Set(
  "int char bool short long float double string vector bitset size_t uint8_t int32_t uint64_t long_long cin cout cerr endl".split(" ")
);

const TOKEN = /(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*")|('(?:\\.|[^'\\\n])*')|(#\s*\w+)|(<[a-z_]+>)|(\b\d[\d.]*(?:[uUlLfF]+)?\b)|(\b[A-Za-z_]\w*\b)/g;

function highlight(src: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(src))) {
    if (m.index > last) out.push(src.slice(last, m.index));
    const [tok, comment, str, chr, pre, hdr, num, word] = m;
    let cls = "";
    if (comment) cls = "text-slate-500 italic";
    else if (str || chr) cls = "text-amber-300";
    else if (pre) cls = "text-pink-400";
    else if (hdr) cls = "text-amber-300";
    else if (num) cls = "text-orange-300";
    else if (word) {
      if (KEYWORDS.has(word)) cls = "text-fuchsia-400";
      else if (TYPES.has(word)) cls = "text-sky-300";
      else if (/^[A-Za-z_]\w*$/.test(word) && src[m.index + tok.length] === "(") cls = "text-emerald-300";
    }
    out.push(
      cls ? (
        <span key={i++} className={cls}>
          {tok}
        </span>
      ) : (
        tok
      )
    );
    last = m.index + tok.length;
  }
  if (last < src.length) out.push(src.slice(last));
  return out;
}

export function CodeBlock({ code, title }: { code: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="my-3 max-w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-2 truncate text-xs text-slate-400">{title ?? "C++"}</span>
        </div>
        <button onClick={copy} className="-my-1 -mr-1 min-h-11 rounded-md px-3 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white active:bg-slate-800 active:text-white">
          {copied ? "Скопировано ✓" : "Копировать"}
        </button>
      </div>
      <pre className="scroll-x overflow-x-auto p-3 font-mono text-[12.5px] leading-relaxed text-slate-200 sm:p-4 sm:text-[13px]" tabIndex={0}>
        <code>{highlight(code)}</code>
      </pre>
    </div>
  );
}
