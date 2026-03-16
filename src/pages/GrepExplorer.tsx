import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

/* ─────────────────────────────────────────────────────────────────────────────
   DESIGN TOKENS  (identical to bash_explainer)
───────────────────────────────────────────────────────────────────────────── */
const T = {
  bg:       "var(--theme-bg)",
  surface:  "var(--theme-surface)",
  surface2: "var(--theme-surface2)",
  border:   "var(--theme-border)",
  border2:  "var(--theme-border2)",
  text:     "var(--theme-text)",
  muted:    "var(--theme-muted)",
  dim:      "var(--theme-dim)",
  sans:     "'DM Sans', sans-serif",
  mono:     "'JetBrains Mono', monospace",
};

/* ─────────────────────────────────────────────────────────────────────────────
   SYNTAX HIGHLIGHTER  (same engine as bash_explainer)
───────────────────────────────────────────────────────────────────────────── */
const SYN = {
  comment:  "#454e62",
  string:   "#3ecb8a",
  keyword:  "#7baaf7",
  varcolor: "#56b6c2",
  flag:     "#e5c07b",
  num:      "#d19a66",
  plain:    "#c8cfe8",
  regex:    "#f0ab48",
  match:    "#e06c75",
};

const MASTER_RE = /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\$\(\([^)]*\)\)|\$\([^)]*\)|\$\{[^}]*\}|\$[\w@#?*!-]+|(-[a-zA-Z0-9]+(?=\s|$|\|))|\b(\d+)\b|\b(grep|egrep|fgrep|rg|cat|echo|find|wc|sort|uniq|head|tail|awk|sed|printf|if|then|else|fi|for|do|done|while|in|exit|local|set|export)\b/g;

function tokenizeLine(line) {
  if (line === undefined || line === null) return [];
  const str = String(line);
  if (/^\s*#/.test(str)) return [{ color: SYN.comment, text: str, italic: true }];
  const result = [];
  let last = 0;
  let m;
  MASTER_RE.lastIndex = 0;
  while ((m = MASTER_RE.exec(str)) !== null) {
    if (m.index > last) result.push({ color: SYN.plain, text: str.slice(last, m.index) });
    const tok = m[0];
    let color = SYN.plain, italic = false;
    if (m[1])                     { color = SYN.comment; italic = true; }
    else if (m[2])                { color = SYN.string; }
    else if (tok.startsWith("$")) { color = SYN.varcolor; }
    else if (m[3])                { color = SYN.flag; }
    else if (m[4] !== undefined)  { color = SYN.num; }
    else if (m[5])                { color = SYN.keyword; }
    result.push({ color, text: tok, italic });
    last = m.index + tok.length;
  }
  if (last < str.length) result.push({ color: SYN.plain, text: str.slice(last) });
  return result;
}

function HighlightedLine({ line }) {
  const tokens = tokenizeLine(line);
  if (tokens.length === 0) return <span>{"\u00a0"}</span>;
  return (
    <>
      {tokens.map((t, i) => (
        <span key={i} style={{ color: t.color, fontStyle: t.italic ? "italic" : "normal" }}>{t.text}</span>
      ))}
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   CODE PANEL
───────────────────────────────────────────────────────────────────────────── */
function CodePanel({ code, filename, tag, tagColor }) {
  const lines = (code || "").split("\n");
  return (
    <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2,
      }}>
        <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>{filename}</span>
        <span style={{
          fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8,
          border: `0.5px solid ${tagColor}`, color: tagColor,
          background: `${tagColor}1e`, letterSpacing: "0.04em",
        }}>{tag}</span>
      </div>
      <pre style={{ padding: "14px 16px", fontFamily: T.mono, fontSize: 12, lineHeight: 1.85, overflowX: "auto", whiteSpace: "pre", margin: 0, background: "transparent" }}>
        {lines.map((line, i) => <div key={i}><HighlightedLine line={line} /></div>)}
      </pre>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   LIVE GREP DEMO  — interactive regex tester
───────────────────────────────────────────────────────────────────────────── */
const DEMO_LINES = [
  "2026-03-15 10:42:01 INFO  Server started on port 8080",
  "2026-03-15 10:42:03 INFO  Connected to database",
  "2026-03-15 10:43:11 ERROR Failed to reach upstream: timeout",
  "2026-03-15 10:43:12 WARN  Retrying connection (attempt 1/3)",
  "2026-03-15 10:43:14 WARN  Retrying connection (attempt 2/3)",
  "2026-03-15 10:43:16 ERROR Connection refused: 10.0.0.5:5432",
  "2026-03-15 10:43:18 INFO  Falling back to read replica",
  "2026-03-15 10:44:02 INFO  Request GET /api/health 200 4ms",
  "2026-03-15 10:44:05 INFO  Request POST /api/users 201 12ms",
  "2026-03-15 10:44:09 ERROR Unhandled exception in worker thread",
  "2026-03-15 10:44:09 ERROR   at process_queue (worker.sh:84)",
  "2026-03-15 10:44:10 INFO  Worker restarted successfully",
];

function LiveDemo() {
  const [pattern, setPattern] = useState("ERROR");
  const [flags, setFlags] = useState({ i: false, v: false, n: true, c: false });
  const [badRegex, setBadRegex] = useState(false);

  let matched = [];
  let countOnly = false;
  try {
    if (pattern) {
      const re = new RegExp(pattern, flags.i ? "i" : "");
      setBadRegex && (badRegex && setBadRegex(false));
      matched = DEMO_LINES.reduce((acc, line, idx) => {
        const hits = re.test(line);
        const include = flags.v ? !hits : hits;
        if (include) acc.push({ line, idx: idx + 1, hit: hits && !flags.v });
        return acc;
      }, []);
      countOnly = flags.c;
    } else {
      matched = DEMO_LINES.map((line, idx) => ({ line, idx: idx + 1, hit: false }));
    }
    if (badRegex) setBadRegex(false);
  } catch (e) {
    matched = [];
    if (!badRegex) setBadRegex(true);
  }

  const highlightMatch = (line, pat, caseInsensitive) => {
    if (!pat) return <span style={{ color: SYN.plain }}>{line}</span>;
    try {
      const re = new RegExp(`(${pat})`, caseInsensitive ? "gi" : "g");
      const parts = line.split(re);
      return parts.map((p, i) =>
        re.test(p) && i % 2 === 1
          ? <span key={i} style={{ color: "#0a0c10", background: "#e5c07b", borderRadius: 2, padding: "0 1px" }}>{p}</span>
          : <span key={i} style={{ color: SYN.plain }}>{p}</span>
      );
    } catch {
      return <span style={{ color: SYN.plain }}>{line}</span>;
    }
  };

  const cmdParts = ["grep"];
  if (flags.i) cmdParts.push("-i");
  if (flags.v) cmdParts.push("-v");
  if (flags.n) cmdParts.push("-n");
  if (flags.c) cmdParts.push("-c");
  const cmd = `${cmdParts.join(" ")} '${pattern || "PATTERN"}' app.log`;

  return (
    <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
      {/* bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
        <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>live demo — app.log</span>
        <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: `0.5px solid #3ecb8a`, color: "#3ecb8a", background: "#3ecb8a1e" }}>interactive</span>
      </div>

      {/* controls */}
      <div style={{ padding: "12px 14px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ flex: "1 1 180px" }}>
          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>pattern</div>
          <input
            value={pattern}
            onChange={e => setPattern(e.target.value)}
            spellCheck={false}
            style={{
              width: "100%", fontFamily: T.mono, fontSize: 12,
              background: "#080a10", border: `0.5px solid ${badRegex ? "#e06c75" : T.border2}`,
              borderRadius: 6, padding: "6px 10px", color: SYN.regex, outline: "none",
            }}
            placeholder="regex pattern…"
          />
        </div>
        <div>
          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>flags</div>
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { f: "i", tip: "-i  case insensitive" },
              { f: "v", tip: "-v  invert match" },
              { f: "n", tip: "-n  line numbers" },
              { f: "c", tip: "-c  count only" },
            ].map(({ f, tip }) => (
              <button
                key={f}
                title={tip}
                onClick={() => setFlags(prev => ({ ...prev, [f]: !prev[f] }))}
                style={{
                  fontFamily: T.mono, fontSize: 12, padding: "5px 10px",
                  borderRadius: 5, border: `0.5px solid`,
                  cursor: "pointer", transition: "all .15s",
                  color: flags[f] ? "#0a0c10" : T.muted,
                  borderColor: flags[f] ? "#e5c07b" : T.border2,
                  background: flags[f] ? "#e5c07b" : "transparent",
                }}
              >
                -{f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* command preview */}
      <div style={{ padding: "8px 14px", borderBottom: `0.5px solid ${T.border}`, background: "#07090d", fontFamily: T.mono, fontSize: 11, color: T.dim }}>
        <span style={{ color: T.dim }}>$ </span>
        <span style={{ color: "#7baaf7" }}>grep </span>
        {Object.entries(flags).filter(([,v]) => v).map(([f]) => (
          <span key={f} style={{ color: "#e5c07b" }}>-{f} </span>
        ))}
        <span style={{ color: "#f0ab48" }}>'{pattern || "PATTERN"}'</span>
        <span style={{ color: SYN.plain }}> app.log</span>
      </div>

      {/* results */}
      <div style={{ padding: "10px 14px", minHeight: 120, maxHeight: 280, overflowY: "auto" }}>
        {badRegex && (
          <div style={{ fontFamily: T.mono, fontSize: 11, color: "#e06c75", padding: "4px 0" }}>invalid regex</div>
        )}
        {!badRegex && countOnly && (
          <div style={{ fontFamily: T.mono, fontSize: 13, color: "#e5c07b", padding: "4px 0" }}>{matched.length}</div>
        )}
        {!badRegex && !countOnly && matched.length === 0 && (
          <div style={{ fontFamily: T.mono, fontSize: 11, color: T.dim, padding: "4px 0" }}>no matches</div>
        )}
        {!badRegex && !countOnly && matched.map(({ line, idx, hit }) => (
          <div key={idx} style={{ display: "flex", gap: 10, fontFamily: T.mono, fontSize: 11, lineHeight: 1.9 }}>
            {flags.n && (
              <span style={{ color: T.dim, minWidth: 24, textAlign: "right", flexShrink: 0, userSelect: "none" }}>{idx}</span>
            )}
            <span>{hit && pattern ? highlightMatch(line, pattern, flags.i) : <span style={{ color: SYN.plain }}>{line}</span>}</span>
          </div>
        ))}
      </div>

      {/* footer stat */}
      {!badRegex && !countOnly && (
        <div style={{ padding: "6px 14px", borderTop: `0.5px solid ${T.border}`, fontFamily: T.mono, fontSize: 10, color: T.dim, background: T.surface2 }}>
          {matched.length} / {DEMO_LINES.length} lines matched
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   DATA
───────────────────────────────────────────────────────────────────────────── */
const SECTIONS = [
  {
    id: "basic",
    label: "basic search",
    color: "#7896f5",
    filename: "terminal",
    role: "grep prints every line that matches a pattern. By default the pattern uses BRE (basic regular expression) rules. Exit codes: 0 = at least one match, 1 = no match, 2 = error (bad pattern or file).",
    attrs: [
      { k: "grep PATTERN FILE", v: "Print every line in FILE that contains PATTERN" },
      { k: "exit 0 / 1",        v: "0 = match found, 1 = no match — useful in conditionals and pipelines" },
      { k: "stdin",             v: "If no FILE is given, grep reads from stdin — making it pipe-friendly" },
      { k: "multiple files",    v: "grep PATTERN f1 f2 — prefixes each match with the filename automatically" },
    ],
    linksLabel: "feeds into",
    links: ["flags", "regex", "pipes"],
    code: `# Search a file for a pattern
grep "ERROR" app.log

# Case-insensitive
grep -i "error" app.log

# Search multiple files
grep "WARN" /var/log/*.log

# Read from stdin via pipe
cat app.log | grep "ERROR"

# Use in a conditional
if grep -q "FATAL" app.log; then
  echo "Fatal errors found"
fi`,
    output: ["2026-03-15 10:43:11 ERROR Failed to reach upstream", "2026-03-15 10:43:16 ERROR Connection refused", "2026-03-15 10:44:09 ERROR Unhandled exception"],
  },
  {
    id: "flags",
    label: "flags",
    color: "#e5c07b",
    filename: "terminal",
    role: "Flags change case sensitivity, invert the match, add line numbers, count lines, recurse into folders, and more. The eight below are the ones you will use most often in log triage and shell scripts.",
    attrs: [
      { k: "-i",  v: "Case insensitive — 'error' matches ERROR, Error, eRrOr" },
      { k: "-v",  v: "Invert match — print lines that do NOT match the pattern" },
      { k: "-n",  v: "Prefix each matching line with its line number in the file" },
      { k: "-c",  v: "Print only a count of matching lines, not the lines themselves" },
      { k: "-l",  v: "Print only the filenames that contain at least one match" },
      { k: "-r",  v: "Recursive — search all files in a directory tree" },
      { k: "-q",  v: "Quiet — no output, just set exit code. Ideal for conditionals" },
      { k: "-A/-B/-C", v: "-A N shows N lines after, -B N before, -C N both sides" },
    ],
    linksLabel: "used with",
    links: ["basic", "regex", "pipes"],
    code: `# Line numbers
grep -n "ERROR" app.log

# Count matches
grep -c "ERROR" app.log

# Invert — show everything except INFO
grep -v "INFO" app.log

# Quiet — just test, no output
grep -q "FATAL" app.log && echo "Fatal found"

# Context — 2 lines around each match
grep -C 2 "ERROR" app.log

# Recursive search in directory
grep -r "password" /etc/

# List only filenames with matches
grep -rl "TODO" ./src/`,
    output: ["3:2026-03-15 10:43:11 ERROR Failed to reach upstream", "6:2026-03-15 10:43:16 ERROR Connection refused", "10:2026-03-15 10:44:09 ERROR Unhandled exception", "---", "3  (count of matching lines)"],
  },
  {
    id: "regex",
    label: "regex",
    color: "#f0ab48",
    filename: "terminal",
    role: "You can choose how grep reads the pattern: BRE (default), extended regex with -E (same as egrep), or literal text with -F (no regex at all). Prefer -E when you want +, ?, |, and () without extra backslashes.",
    attrs: [
      { k: ".",      v: "Any single character except newline" },
      { k: "^  $",   v: "Anchor to start (^) or end ($) of line" },
      { k: "*  +  ?",v: "Zero-or-more, one-or-more, zero-or-one (need -E for + and ?)" },
      { k: "[abc]",  v: "Character class — match any one of a, b, or c" },
      { k: "[^abc]", v: "Negated class — match any character except a, b, or c" },
      { k: "a|b",    v: "Alternation — match a or b (need -E)" },
      { k: "()",     v: "Grouping — combine with | or quantifiers (need -E)" },
      { k: "\\b",    v: "Word boundary — 'error' won't match 'errors' with \\berror\\b" },
    ],
    linksLabel: "used with",
    links: ["basic", "flags", "extended"],
    code: `# Anchor to start of line
grep "^2026-03-15" app.log

# Anchor to end of line
grep "ms$" app.log

# Extended regex: one-or-more, alternation
grep -E "ERROR|WARN" app.log
grep -E "attempt [0-9]+" app.log

# Character class
grep "[0-9]\{3\}ms" app.log    # BRE
grep -E "[0-9]{3}ms" app.log   # ERE

# Word boundary
grep -w "GET" app.log

# Fixed string (no regex), fastest
grep -F "10.0.0.5:5432" app.log`,
    output: ["2026-03-15 10:44:02 INFO  Request GET /api/health 200 4ms", "2026-03-15 10:44:05 INFO  Request POST /api/users 201 12ms", "2026-03-15 10:43:12 WARN  Retrying (attempt 1/3)", "2026-03-15 10:43:14 WARN  Retrying (attempt 2/3)"],
  },
  {
    id: "extended",
    label: "grep -E / egrep",
    color: "#c792ea",
    filename: "terminal",
    role: "grep -E turns on ERE (extended regular expressions): metacharacters like +, ?, |, (), and {} work without backslashes. In new scripts, default to grep -E unless you need BRE or -F. egrep is the same as grep -E.",
    attrs: [
      { k: "grep -E",  v: "Enable ERE — cleaner syntax, no backslash escaping for most metacharacters" },
      { k: "+",        v: "One or more — [0-9]+ matches one or more digits" },
      { k: "?",        v: "Zero or one — colou?r matches both 'color' and 'colour'" },
      { k: "|",        v: "Alternation — ERROR|WARN matches either word on a line" },
      { k: "()",       v: "Grouping — (ERROR|WARN): groups the alternation" },
      { k: "{n,m}",    v: "Repeat range — [0-9]{3} matches exactly 3 digits" },
    ],
    linksLabel: "extends",
    links: ["regex", "flags", "pipes"],
    code: `# Match ERROR or WARN
grep -E "ERROR|WARN" app.log

# IP address pattern
grep -E "([0-9]{1,3}\.){3}[0-9]{1,3}" app.log

# HTTP status codes 4xx or 5xx
grep -E " (4|5)[0-9]{2} " app.log

# Log level followed by a message
grep -E "^.{20}(ERROR|WARN|INFO)" app.log

# Optional character
grep -E "colou?r" dictionary.txt

# Repeated group
grep -E "^(WARN: ){2}" app.log`,
    output: ["2026-03-15 10:43:11 ERROR Failed to reach upstream: timeout", "2026-03-15 10:43:12 WARN  Retrying connection (attempt 1/3)", "2026-03-15 10:43:16 ERROR Connection refused: 10.0.0.5:5432"],
  },
  {
    id: "pipes",
    label: "grep in pipes",
    color: "#3ecb8a",
    filename: "terminal",
    role: "grep reads stdin and writes stdout, so it fits in the middle of a pipeline. Pair it with awk, sort, uniq, wc, or cut to filter and summarize logs without a separate script.",
    attrs: [
      { k: "| grep",     v: "Filter lines from any command's output — the most common usage pattern" },
      { k: "grep | wc",  v: "Count matching lines: grep 'ERROR' log | wc -l" },
      { k: "grep | awk", v: "Filter then extract fields: grep 'ERROR' | awk '{print $5}'" },
      { k: "grep | sort | uniq", v: "Find unique matching values — common for extracting unique IPs or users" },
    ],
    linksLabel: "connects to",
    links: ["basic", "flags", "extended"],
    code: `# Count errors in the last hour
grep "10:4" app.log | grep "ERROR" | wc -l

# Extract unique error messages
grep "ERROR" app.log | awk '{print $5}' | sort | uniq -c

# Find all unique IPs in access log
grep -oE "([0-9]{1,3}\.){3}[0-9]{1,3}" access.log \\
  | sort | uniq -c | sort -rn | head -10

# Show errors with 2 lines of context, page it
grep -C 2 "ERROR" app.log | less

# Grep inside a find
find /var/log -name "*.log" -exec grep -l "ERROR" {} +

# Multi-stage pipeline
journalctl -u nginx | grep -v "GET /health" | grep "40[0-9]"`,
    output: ["3", "      2 Failed to reach upstream: timeout", "      1 Connection refused: 10.0.0.5:5432", "      1 Unhandled exception in worker thread"],
  },
  {
    id: "scripting",
    label: "in scripts",
    color: "#56b6c2",
    filename: "monitor.sh",
    role: "In scripts, grep drives if/while tests and quick checks. Use -q for a silent match (no printed lines): the exit code alone tells you whether the pattern was found.",
    attrs: [
      { k: "grep -q",    v: "Silent check — returns 0 if match found, 1 if not. No output to suppress" },
      { k: "grep -o",    v: "Print only the matching part of the line, not the whole line" },
      { k: "grep -m N",  v: "Stop after N matches — useful for early exit on large files" },
      { k: "PATTERN var",v: "Store patterns in variables and pass them to grep for reuse across checks" },
    ],
    linksLabel: "uses concepts from",
    links: ["flags", "pipes", "extended"],
    code: `#!/bin/bash
set -euo pipefail

LOG="/var/log/app/app.log"
ERROR_PATTERN="(ERROR|FATAL)"
THRESHOLD=10

# Silent check — use exit code only
if grep -qE "$ERROR_PATTERN" "$LOG"; then
  echo "[WARN] Errors detected in $LOG"
fi

# Count and threshold check
count=$(grep -cE "$ERROR_PATTERN" "$LOG" || true)
if [ "$count" -gt "$THRESHOLD" ]; then
  echo "[ALERT] $count errors exceed threshold of $THRESHOLD"
  exit 1
fi

# Extract matching values only
grep -oE "[0-9]+ms" "$LOG" | sort -n | tail -5

# Validate config file has required key
if ! grep -q "^database_url" config.ini; then
  echo "[ERR] Missing database_url in config"
  exit 1
fi

echo "[OK] Log check passed — $count errors found"`,
    output: ["[WARN] Errors detected in /var/log/app/app.log", "4ms", "12ms", "[OK] Log check passed — 3 errors found"],
  },
];

const FLOW_ORDER = ["basic", "flags", "regex", "extended", "pipes", "scripting"];

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default function GrepExplorer() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("basic");
  const [page, setPage] = useState("explorer"); // "explorer" | "demo"
  const active = SECTIONS.find(s => s.id === activeId) || SECTIONS[0];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=DM+Sans:wght@300;400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .blk-btn {
          padding: 6px 14px; border-radius: 6px;
          border: 1.5px solid ${T.border2}; background: transparent;
          cursor: pointer; font-family: ${T.mono}; font-size: 12px;
          color: ${T.muted}; transition: all .15s; line-height: 1;
        }
        .blk-btn:hover { color: ${T.text}; border-color: #555e72; }

        .chip {
          font-family: ${T.mono}; font-size: 11px; padding: 2px 9px;
          border-radius: 10px; cursor: pointer; border: 0.5px solid;
          background: transparent; transition: opacity .15s; display: inline-block; line-height: 1.6;
        }
        .chip:hover { opacity: .7; }

        .flow-node {
          font-family: ${T.mono}; font-size: 11px; font-weight: 500;
          padding: 5px 10px; border-radius: 5px; border: 0.5px solid;
          cursor: pointer; white-space: nowrap; transition: opacity .15s;
          background: transparent; line-height: 1;
        }
        .flow-node:hover { opacity: .75; }
        .flow-node.fn-dim { opacity: 0.18; }

        .mini-card {
          background: ${T.surface}; border: 0.5px solid ${T.border};
          border-radius: 10px; padding: 12px 14px; cursor: pointer; transition: border-color .15s;
        }

        .nav-tab {
          font-family: ${T.mono}; font-size: 12px; padding: 6px 16px;
          border-radius: 6px; border: 0.5px solid ${T.border2};
          background: transparent; cursor: pointer; color: ${T.muted};
          transition: all .15s; line-height: 1;
        }
        .nav-tab:hover { color: ${T.text}; border-color: #555e72; }

        .back-link {
          font-family: ${T.mono}; font-size: 11px; color: ${T.dim};
          background: none; border: none; cursor: pointer;
          display: inline-flex; align-items: center; gap: 5px;
          padding: 0; transition: color .15s; letter-spacing: 0.02em;
        }
        .back-link:hover { color: ${T.muted}; }

        .prose-eyebrow::after { content: ''; flex: 1; height: 1px; background: ${T.border}; }

        input:focus { outline: none; border-color: #3ecb8a !important; }

        @media (max-width: 640px) {
          .two-col { grid-template-columns: 1fr !important; }
          .grid-3  { grid-template-columns: 1fr !important; }
          .hero-pad { padding: 2.5rem 0 2rem !important; }
          .page-pad { padding: 0 1rem 4rem !important; }
        }
      `}</style>

      <div style={{ background: T.bg, color: T.text, fontFamily: T.sans, fontSize: 15, lineHeight: 1.6, minHeight: "100vh" }}>
        <div className="page-pad" style={{ maxWidth: 1060, margin: "0 auto", padding: "0 2rem 6rem" }}>

          {/* ── Hero ── */}
          <header className="hero-pad" style={{ padding: "4rem 0 3rem", borderBottom: `1px solid ${T.border}`, marginBottom: "3rem" }}>

            {/* breadcrumb */}
            <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: 8 }}>
              <button type="button" className="back-link" onClick={() => navigate("/")}>
                ← home
              </button>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.border2 }}>/</span>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: "#3ecb8a" }}>grep</span>
            </div>

            <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "#3ecb8a", marginBottom: "1rem" }}>
              Bash · Pipes &amp; Filters · grep
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.8rem)", fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "0.8rem" }}>
              <span style={{ color: "#3ecb8a" }}>grep</span> explorer
            </h1>
            <p style={{ fontSize: "1rem", color: T.muted, maxWidth: "60ch", fontWeight: 300 }}>
              The workhorse of log analysis and shell scripting. Click any concept to see how grep's flags, regex flavors, and pipeline patterns fit together.
            </p>

            {/* page tabs */}
            <div style={{ display: "flex", gap: 8, marginTop: "1.5rem" }}>
              <button
                className="nav-tab"
                onClick={() => setPage("explorer")}
                style={page === "explorer" ? { background: "rgba(56,203,138,0.12)", borderColor: "#3ecb8a", color: "#3ecb8a" } : {}}
              >
                concepts
              </button>
              <button
                className="nav-tab"
                onClick={() => setPage("demo")}
                style={page === "demo" ? { background: "rgba(56,203,138,0.12)", borderColor: "#3ecb8a", color: "#3ecb8a" } : {}}
              >
                live demo
              </button>
            </div>
          </header>

          {/* ══════════════════════ LIVE DEMO PAGE ══════════════════════ */}
          {page === "demo" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <style>{`@keyframes fadeIn { from { opacity:0; transform:translateY(4px) } to { opacity:1; transform:none } }`}</style>
              <div style={{ marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.4rem" }}>Interactive grep sandbox</h2>
                <p style={{ color: T.muted, fontSize: "0.9rem", fontWeight: 300 }}>
                  Type a pattern, toggle flags, and see matches update in real time against a sample log file.
                </p>
              </div>
              <LiveDemo />

              {/* cheat-sheet strip */}
              <div style={{ marginTop: 24 }}>
                <div className="prose-eyebrow" style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
                  quick patterns to try
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
                  {[
                    { label: "All errors",        pat: "ERROR",                     flags: "-n" },
                    { label: "Errors or warnings", pat: "ERROR|WARN",               flags: "-E -n" },
                    { label: "Lines without INFO", pat: "INFO",                     flags: "-v" },
                    { label: "HTTP 2xx status",    pat: " 2[0-9]{2} ",              flags: "-E" },
                    { label: "Response time >9ms", pat: "[0-9]{2,}ms",              flags: "-E" },
                    { label: "IP addresses",       pat: "([0-9]{1,3}\\.){3}[0-9]+", flags: "-E -o" },
                  ].map(item => (
                    <div
                      key={item.label}
                      onClick={() => {
                        /* extract flags into state */
                        const fi = item.flags.includes("-i");
                        const fv = item.flags.includes("-v");
                        const fn = item.flags.includes("-n");
                        const fc = item.flags.includes("-c");
                        /* setFlags & setPattern via interaction */
                        document.querySelector('input[placeholder="regex pattern…"]').value = item.pat;
                        document.querySelector('input[placeholder="regex pattern…"]').dispatchEvent(new Event("input", { bubbles: true }));
                      }}
                      style={{ background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 8, padding: "10px 14px", cursor: "pointer", transition: "border-color .15s" }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = "#3ecb8a"}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                    >
                      <div style={{ fontFamily: T.mono, fontSize: 11, color: "#3ecb8a", marginBottom: 3 }}>{item.label}</div>
                      <div style={{ fontFamily: T.mono, fontSize: 11, color: T.dim }}>{item.pat}</div>
                      <div style={{ fontFamily: T.mono, fontSize: 10, color: T.border2, marginTop: 2 }}>flags: {item.flags}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ CONCEPTS PAGE ══════════════════════ */}
          {page === "explorer" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <style>{`@keyframes fadeIn { from { opacity:0; transform:translateY(4px) } to { opacity:1; transform:none } }`}</style>

              {/* ── Widget ── */}
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden" }}>

                {/* titlebar */}
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 16px", background: T.surface2, borderBottom: `1px solid ${T.border}` }}>
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
                  <span style={{ fontFamily: T.mono, fontSize: "0.68rem", color: T.muted, marginLeft: 4 }}>
                    grep_explorer — click a concept to explore
                  </span>
                </div>

                <div style={{ padding: 20 }}>

                  {/* selector */}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
                    {SECTIONS.map(s => (
                      <button
                        key={s.id}
                        className="blk-btn"
                        onClick={() => setActiveId(s.id)}
                        style={activeId === s.id ? { background: `${s.color}26`, borderColor: s.color, color: s.color } : {}}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {/* two-column */}
                  <div className="two-col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, alignItems: "start" }}>

                    {/* Info card */}
                    <div style={{ border: `0.5px solid ${T.border2}`, borderRadius: 10, overflow: "hidden", background: T.surface2 }}>
                      <div style={{
                        padding: "10px 14px", borderBottom: `0.5px solid ${T.border}`,
                        borderLeft: `3px solid ${active.color}`,
                        display: "flex", alignItems: "center", gap: 8,
                      }}>
                        <span style={{ width: 10, height: 10, borderRadius: "50%", background: active.color, flexShrink: 0, display: "inline-block" }} />
                        <span style={{ fontFamily: T.mono, fontSize: 13, fontWeight: 500, color: active.color }}>{active.label}</span>
                      </div>
                      <div style={{ padding: "13px 14px" }}>
                        <p style={{ fontSize: 13, color: T.muted, lineHeight: 1.65, marginBottom: 12 }}>{active.role}</p>

                        <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 12 }}>
                          {active.attrs.map((a, i) => (
                            <div key={i} style={{ display: "flex", gap: 8, fontSize: 12 }}>
                              <span style={{ fontFamily: T.mono, color: T.dim, minWidth: 90, flexShrink: 0 }}>{a.k}</span>
                              <span style={{ color: T.muted, lineHeight: 1.4 }}>{a.v}</span>
                            </div>
                          ))}
                        </div>

                        <div style={{ fontFamily: T.mono, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: T.dim, marginBottom: 6 }}>
                          {active.linksLabel}
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 14 }}>
                          {active.links.map(lid => {
                            const linked = SECTIONS.find(s => s.id === lid);
                            if (!linked) return null;
                            return (
                              <button key={lid} className="chip" onClick={() => setActiveId(lid)}
                                style={{ color: linked.color, borderColor: linked.color }}>
                                {linked.label}
                              </button>
                            );
                          })}
                        </div>

                        {/* terminal output */}
                        <div style={{ padding: "10px 12px", background: "#080a10", borderRadius: 6, border: `0.5px solid ${T.border}` }}>
                          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
                            terminal output
                          </div>
                          {active.output.map((line, i) => (
                            <div key={i} style={{
                              fontFamily: T.mono, fontSize: 11, lineHeight: 1.8,
                              color: line === "---" ? T.dim
                                   : line.includes("ERROR") || line.includes("FATAL") ? "#e06c75"
                                   : line.includes("WARN") ? "#e5c07b"
                                   : line.startsWith("[") ? "#28c840"
                                   : line.startsWith("$") ? T.dim
                                   : "#7a9ec2",
                            }}>{line}</div>
                          ))}
                        </div>

                        {/* try in demo button */}
                        <button
                          onClick={() => setPage("demo")}
                          style={{
                            marginTop: 10, width: "100%", padding: "7px 0",
                            fontFamily: T.mono, fontSize: 11, cursor: "pointer",
                            background: "rgba(56,203,138,0.07)",
                            border: `0.5px solid rgba(56,203,138,0.3)`,
                            borderRadius: 6, color: "#3ecb8a",
                            transition: "all .15s", letterSpacing: "0.04em",
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(56,203,138,0.14)"; e.currentTarget.style.borderColor = "#3ecb8a"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(56,203,138,0.07)"; e.currentTarget.style.borderColor = "rgba(56,203,138,0.3)"; }}
                        >
                          try it in the live demo →
                        </button>
                      </div>
                    </div>

                    {/* Code panel */}
                    <CodePanel
                      code={active.code}
                      filename={active.filename}
                      tag={active.label}
                      tagColor={active.color}
                    />
                  </div>

                  {/* Flow bar */}
                  <div style={{ marginTop: 14, padding: "12px 14px", border: `0.5px solid ${T.border}`, borderRadius: 10, background: T.surface2 }}>
                    <div style={{ fontFamily: T.mono, fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.dim, marginBottom: 9 }}>
                      complexity progression — click to jump
                    </div>
                    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 6 }}>
                      {FLOW_ORDER.map((fid, i) => {
                        const s = SECTIONS.find(x => x.id === fid);
                        const isActive = fid === activeId;
                        const isLinked = active.links.includes(fid);
                        const isDim    = !isActive && !isLinked;
                        return (
                          <span key={fid} style={{ display: "inline-flex", alignItems: "center" }}>
                            <button
                              className={`flow-node${isDim ? " fn-dim" : ""}`}
                              onClick={() => setActiveId(fid)}
                              style={{ color: s.color, borderColor: s.color, background: isActive ? `${s.color}26` : "transparent" }}
                            >
                              {s.label}
                            </button>
                            {i < FLOW_ORDER.length - 1 && (
                              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.dim, padding: "0 5px", opacity: isDim ? 0.15 : 0.5 }}>→</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                </div>
              </div>

              {/* ── Prose ── */}
              <section style={{ marginTop: "4rem" }}>
                <div className="prose-eyebrow" style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.2rem" }}>
                  How it all fits together
                </div>
                <h2 style={{ fontSize: "1.3rem", fontWeight: 500, marginBottom: "0.75rem", letterSpacing: "-0.01em" }}>
                  One tool, six patterns
                </h2>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75 }}>
                  grep is designed to do one thing: filter lines. Everything else flows from that. Basic search gives you the shape, flags give you control over what "match" means, regex gives you power over the pattern itself, and pipes make it composable with every other Unix tool.
                </p>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75, marginTop: "0.6rem" }}>
                  In shell scripts, <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#3ecb8a", background: "rgba(56,203,138,0.1)", padding: "1px 5px", borderRadius: 3 }}>grep -q</code> is the most important flag — it suppresses all output and lets you use grep as a pure boolean test inside <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#3ecb8a", background: "rgba(56,203,138,0.1)", padding: "1px 5px", borderRadius: 3 }}>if</code> statements without capturing stdout.
                </p>

                <div className="grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10, marginTop: "1.2rem" }}>
                  {SECTIONS.map(s => (
                    <div
                      key={s.id}
                      className="mini-card"
                      onClick={() => { setActiveId(s.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = s.color}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                    >
                      <div style={{ fontFamily: T.mono, fontSize: 11, fontWeight: 500, marginBottom: 5, color: s.color }}>{s.label}</div>
                      <p style={{ fontSize: "0.8rem", color: T.muted, fontWeight: 300, lineHeight: 1.5 }}>
                        {s.role.length > 90 ? s.role.slice(0, 90) + "…" : s.role}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Related guides */}
                <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: `1px solid ${T.border}` }}>
                  <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, marginBottom: "0.9rem" }}>
                    Related guides
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {[
                      { icon: "#!",  color: "#7896f5", label: "bash concepts →",  sub: "Pipes, loops, and functions that grep lives inside", to: "/bash" },
                      { icon: "git", color: "#f0ab48", label: "git explorer →",    sub: "grep -S to search commit history and git log output", to: "/git" },
                      { icon: "ci",  color: "#e8663d", label: ".gitlab-ci.yml →",  sub: "Parsing pipeline logs and artifact files with grep", to: "/gitlab-ci" },
                      { icon: "sa",  color: "#c792ea", label: "sed & awk →",        sub: "Combine with grep for full text processing pipelines", to: "/sed-awk" },
                      { icon: ".*",  color: "#f0ab48", label: "regex explorer →",   sub: "The pattern syntax powering every grep search", to: "/regex" },
                    ].map(item => (
                      <Link key={item.label} to={item.to}
                        style={{ display: "inline-flex", alignItems: "center", gap: 12, background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 10, padding: "12px 16px", cursor: "pointer", transition: "border-color .15s", textDecoration: "none", color: "inherit" }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = item.color}
                        onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                      >
                        <span style={{ fontFamily: T.mono, fontSize: item.icon.length > 1 ? 13 : 20, color: item.color, lineHeight: 1, flexShrink: 0 }}>{item.icon}</span>
                        <div>
                          <div style={{ fontFamily: T.mono, fontSize: 12, fontWeight: 500, color: item.color, marginBottom: 2 }}>{item.label}</div>
                          <div style={{ fontSize: "0.78rem", color: T.muted, fontWeight: 300 }}>{item.sub}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* back to bash link */}
                <div style={{ marginTop: "3rem", paddingTop: "2rem", borderTop: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <button type="button" className="back-link" onClick={() => navigate("/")}>
                    ← back to home
                  </button>
                  <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.08em" }}>
                    bash · pipes &amp; filters · grep
                  </div>
                </div>
              </section>

            </div>
          )}

        </div>
      </div>
    </>
  );
}
