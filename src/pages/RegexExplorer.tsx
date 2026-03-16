import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

/* ─────────────────────────────────────────────────────────────────────────────
   DESIGN TOKENS
───────────────────────────────────────────────────────────────────────────── */
const T = {
  bg: "var(--theme-bg)",
  surface: "var(--theme-surface)",
  surface2: "var(--theme-surface2)",
  border: "var(--theme-border)",
  border2: "var(--theme-border2)",
  text: "var(--theme-text)",
  muted: "var(--theme-muted)",
  dim: "var(--theme-dim)",
  sans: "'DM Sans', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

/* ─────────────────────────────────────────────────────────────────────────────
   SYNTAX HIGHLIGHTER  (shell/tool-aware)
───────────────────────────────────────────────────────────────────────────── */
const SYN = {
  comment: "#454e62",
  string: "#3ecb8a",
  keyword: "#7baaf7",
  varcolor: "#56b6c2",
  flag: "#e5c07b",
  num: "#d19a66",
  plain: "#c8cfe8",
  regex: "#f0ab48",
};

const MASTER_RE = /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\$\(\([^)]*\)\)|\$\([^)]*\)|\$\{[^}]*\}|\$[\w@#?*!-]+|(-[a-zA-Z0-9]+(?=\s|$|\|))|\b(\d+)\b|\b(grep|sed|awk|python|perl|git|echo|cat|find|if|then|else|fi|for|do|done|while|in|exit|set|export|local|import|re|match|search|findall|sub|compile|true|false|BEGIN|END|print)\b/g;

function tokenizeLine(line) {
  if (line === undefined || line === null) return [];
  const str = String(line);
  if (/^\s*#/.test(str)) return [{ color: SYN.comment, text: str, italic: true }];
  const result = [];
  let last = 0, m;
  MASTER_RE.lastIndex = 0;
  while ((m = MASTER_RE.exec(str)) !== null) {
    if (m.index > last) result.push({ color: SYN.plain, text: str.slice(last, m.index) });
    const tok = m[0];
    let color = SYN.plain, italic = false;
    if (m[1]) { color = SYN.comment; italic = true; }
    else if (m[2]) { color = SYN.string; }
    else if (tok.startsWith("$")) { color = SYN.varcolor; }
    else if (m[3]) { color = SYN.flag; }
    else if (m[4] !== undefined) { color = SYN.num; }
    else if (m[5]) { color = SYN.keyword; }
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
   LIVE REGEX TESTER
───────────────────────────────────────────────────────────────────────────── */
const TEST_SUBJECTS = [
  "alice@engineering.local",
  "bob@product.local",
  "2026-03-15 10:43:11 ERROR Failed to reach 10.0.0.5:5432",
  "2026-03-15 10:44:02 INFO  GET /api/health HTTP/1.1 200 4ms",
  "v1.4.2",
  "v2.0.0-beta.1",
  "feature/JIRA-1234-add-auth",
  "  leading and trailing spaces  ",
  "Phone: +1 867 5309",
  "SHA: a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
];

const PRESETS = [
  { label: "email address", pattern: "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}", flags: "g" },
  { label: "IPv4 address", pattern: "\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b", flags: "g" },
  { label: "semver tag", pattern: "^v\\d+\\.\\d+\\.\\d+", flags: "" },
  { label: "ISO date", pattern: "\\d{4}-\\d{2}-\\d{2}", flags: "g" },
  { label: "HTTP method+path", pattern: "(GET|POST|PUT|DELETE|PATCH) (\/\\S*)", flags: "g" },
  { label: "log level", pattern: "\\b(ERROR|WARN|INFO|DEBUG)\\b", flags: "g" },
  { label: "git branch slug", pattern: "[A-Z]+-\\d+", flags: "g" },
  { label: "40-char SHA", pattern: "\\b[0-9a-f]{40}\\b", flags: "gi" },
];

function highlight(subject, pattern, flags) {
  if (!pattern) return [{ text: subject, matched: false }];
  try {
    const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
    const parts = [];
    let last = 0;
    let m;
    re.lastIndex = 0;
    while ((m = re.exec(subject)) !== null) {
      if (m.index > last) parts.push({ text: subject.slice(last, m.index), matched: false });
      parts.push({ text: m[0], matched: true });
      last = m.index + m[0].length;
      if (m[0].length === 0) { re.lastIndex++; }
    }
    if (last < subject.length) parts.push({ text: subject.slice(last), matched: false });
    return parts;
  } catch {
    return [{ text: subject, matched: false }];
  }
}

function LiveTester() {
  const [pattern, setPattern] = useState(PRESETS[0].pattern);
  const [flags, setFlags] = useState(PRESETS[0].flags);
  const [badRegex, setBadRegex] = useState(false);
  const [groups, setGroups] = useState([]);

  useEffect(() => {
    try {
      const re = new RegExp(pattern, flags);
      setBadRegex(false);
      // collect capture groups from first match across all subjects
      const allGroups = [];
      for (const subj of TEST_SUBJECTS) {
        const m = subj.match(re);
        if (m && m.length > 1) {
          m.slice(1).forEach((g, i) => { if (g !== undefined) allGroups.push({ n: i + 1, val: g }); });
          if (allGroups.length) break;
        }
      }
      setGroups(allGroups);
    } catch {
      setBadRegex(true);
      setGroups([]);
    }
  }, [pattern, flags]);

  const matchCount = (() => {
    if (!pattern || badRegex) return 0;
    try {
      const re = new RegExp(pattern, "g");
      return TEST_SUBJECTS.reduce((n, s) => n + (s.match(re) || []).length, 0);
    } catch { return 0; }
  })();

  const FLAG_OPTS = [
    { f: "g", tip: "global — find all matches" },
    { f: "i", tip: "case insensitive" },
    { f: "m", tip: "multiline — ^ and $ match line boundaries" },
    { f: "s", tip: "dotAll — . matches newline" },
  ];

  return (
    <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
      {/* titlebar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
        <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>regex tester</span>
        <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: "0.5px solid #f0ab48", color: "#f0ab48", background: "#f0ab4820" }}>interactive</span>
      </div>

      {/* controls */}
      <div style={{ padding: "12px 14px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
        {/* pattern input */}
        <div style={{ flex: "1 1 240px" }}>
          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>pattern</div>
          <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
            <span style={{ fontFamily: T.mono, fontSize: 13, color: T.dim, padding: "6px 8px", background: "#080a10", border: `0.5px solid ${badRegex ? "#e06c75" : T.border2}`, borderRight: "none", borderRadius: "6px 0 0 6px" }}>/</span>
            <input
              value={pattern}
              onChange={e => setPattern(e.target.value)}
              spellCheck={false}
              style={{
                flex: 1, fontFamily: T.mono, fontSize: 12,
                background: "#080a10",
                border: `0.5px solid ${badRegex ? "#e06c75" : T.border2}`,
                borderLeft: "none", borderRight: "none",
                padding: "6px 8px", color: SYN.regex, outline: "none",
              }}
            />
            <span style={{ fontFamily: T.mono, fontSize: 13, color: T.dim, padding: "6px 8px", background: "#080a10", border: `0.5px solid ${badRegex ? "#e06c75" : T.border2}`, borderLeft: "none", borderRadius: "0 6px 6px 0" }}>/{flags}</span>
          </div>
          {badRegex && <div style={{ fontFamily: T.mono, fontSize: 10, color: "#e06c75", marginTop: 3 }}>invalid pattern</div>}
        </div>

        {/* flags */}
        <div>
          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>flags</div>
          <div style={{ display: "flex", gap: 5 }}>
            {FLAG_OPTS.map(({ f, tip }) => {
              const active = flags.includes(f);
              return (
                <button key={f} title={tip}
                  onClick={() => setFlags(prev => active ? prev.replace(f, "") : prev + f)}
                  style={{
                    fontFamily: T.mono, fontSize: 12, padding: "5px 10px", borderRadius: 5,
                    border: `0.5px solid ${active ? "#f0ab48" : T.border2}`,
                    background: active ? "#f0ab4820" : "transparent",
                    color: active ? "#f0ab48" : T.muted,
                    cursor: "pointer", transition: "all .15s",
                  }}>{f}</button>
              );
            })}
          </div>
        </div>

        {/* presets */}
        <div style={{ flex: "1 1 100%" }}>
          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>presets</div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {PRESETS.map(p => (
              <button key={p.label}
                onClick={() => { setPattern(p.pattern); setFlags(p.flags); }}
                style={{
                  fontFamily: T.mono, fontSize: 11, padding: "4px 10px", borderRadius: 5,
                  border: `0.5px solid ${pattern === p.pattern ? "#f0ab48" : T.border2}`,
                  background: pattern === p.pattern ? "#f0ab4818" : "transparent",
                  color: pattern === p.pattern ? "#f0ab48" : T.muted,
                  cursor: "pointer", transition: "all .15s",
                }}>{p.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* test subjects */}
      <div style={{ padding: "10px 14px", maxHeight: 320, overflowY: "auto" }}>
        {TEST_SUBJECTS.map((subj, i) => {
          const parts = highlight(subj, badRegex ? "" : pattern, flags);
          const hasMatch = parts.some(p => p.matched);
          return (
            <div key={i} style={{
              display: "flex", alignItems: "baseline", gap: 10,
              fontFamily: T.mono, fontSize: 11, lineHeight: 1.9,
              opacity: !pattern || hasMatch ? 1 : 0.3,
            }}>
              <span style={{ color: T.dim, minWidth: 16, textAlign: "right", userSelect: "none", flexShrink: 0 }}>{i + 1}</span>
              <span>
                {parts.map((p, pi) =>
                  p.matched
                    ? <mark key={pi} style={{ background: "#f0ab4830", color: "#f0ab48", borderRadius: 2, padding: "0 1px", outline: "1px solid #f0ab4860" }}>{p.text}</mark>
                    : <span key={pi} style={{ color: SYN.plain }}>{p.text}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      {/* footer: match count + capture groups */}
      <div style={{ padding: "8px 14px", borderTop: `0.5px solid ${T.border}`, background: T.surface2, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontFamily: T.mono, fontSize: 10, color: matchCount > 0 ? "#3ecb8a" : T.dim }}>
          {matchCount} match{matchCount !== 1 ? "es" : ""} across {TEST_SUBJECTS.length} subjects
        </span>
        {groups.length > 0 && (
          <span style={{ fontFamily: T.mono, fontSize: 10, color: T.dim }}>
            capture groups: {groups.map(g => <span key={g.n} style={{ color: "#c792ea", marginRight: 8 }}>${"{"}${g.n}{"}"} = "{g.val}"</span>)}
          </span>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   DATA
───────────────────────────────────────────────────────────────────────────── */
const SECTIONS = [
  {
    id: "literals",
    label: "literals & metacharacters",
    color: "#7896f5",
    filename: "terminal",
    role: "A regular expression (regex) mixes literal characters with metacharacters (. * + ? ^ $ | and so on). Literals match themselves; metacharacters need a backslash to match literally (e.g. \\.). Mastering literals vs escaping comes first.",
    attrs: [
      { k: "literal char", v: "Matches that exact character. 'cat' matches the sequence c-a-t" },
      { k: ".", v: "Any single character except newline (in default mode)" },
      { k: "\\.", v: "Escaped dot — matches a literal period. Escape any metachar with \\" },
      { k: "^", v: "Anchors to start of string (or line in multiline mode)" },
      { k: "$", v: "Anchors to end of string (or line in multiline mode)" },
      { k: "|", v: "Alternation — cat|dog matches 'cat' or 'dog'" },
      { k: "\\\\", v: "Escaped backslash — matches a literal backslash character" },
    ],
    linksLabel: "foundation for",
    links: ["quantifiers", "character-classes", "anchors"],
    code: String.raw`# Literal match
grep "ERROR" app.log

# Dot matches any character
grep "ERR.R" app.log       # matches ERROR, ERR0R, ERR R

# Escape a metacharacter — match literal dot
grep "10\.0\.0\.5" app.log

# Alternation: match ERROR or WARN
grep -E "ERROR|WARN" app.log

# Pipe in sed substitution
sed 's/cat\|dog/pet/g' animals.txt   # BRE
sed -E 's/cat|dog/pet/g' animals.txt # ERE

# Python — same concepts
python3 -c "
import re
print(re.findall(r'ERROR|WARN', '10:43 ERROR timeout'))
"`,
    output: [
      "2026-03-15 10:43:11 ERROR Failed to reach upstream",
      "['ERROR']",
    ],
  },
  {
    id: "character-classes",
    label: "character classes",
    color: "#3ecb8a",
    filename: "terminal",
    role: "A character class [...] picks one character from a set—digits [0-9], negation [^abc], or POSIX names like [[:digit:]]. Use it when you mean “any of these” instead of an exact string.",
    attrs: [
      { k: "[abc]", v: "Match a, b, or c — any one character from the set" },
      { k: "[a-z]", v: "Range — any lowercase letter. Combine: [a-zA-Z0-9]" },
      { k: "[^abc]", v: "Negated class — any character except a, b, or c" },
      { k: "\\d / \\D", v: "Digit [0-9] / non-digit. Supported in ERE, Python, Perl, JS" },
      { k: "\\w / \\W", v: "Word char [a-zA-Z0-9_] / non-word" },
      { k: "\\s / \\S", v: "Whitespace [ \\t\\n\\r] / non-whitespace" },
      { k: "[:alpha:]", v: "POSIX class — use inside [...]: [[:alpha:]] matches letters" },
      { k: "[:digit:]", v: "POSIX class for digits — portable across all POSIX tools" },
    ],
    linksLabel: "used with",
    links: ["quantifiers", "anchors", "groups"],
    code: String.raw`# Match any digit sequence
grep -E "[0-9]+" app.log
grep -E "\d+" app.log       # ERE with shorthand

# Hex color code
grep -E "#[0-9a-fA-F]{6}" styles.css

# POSIX classes in grep/sed (portable)
grep "[[:digit:]]" file.txt
sed 's/[[:upper:]]/*/g' file.txt

# Negated class — non-alphanumeric chars
grep -E "[^a-zA-Z0-9]" filename.txt

# Word boundary + character class
grep -E "\b[A-Z]{2,}\b" file.txt    # all-caps words

# Python shorthand classes
python3 -c "
import re
print(re.findall(r'\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}',
  '10:43:11 ERROR reach 10.0.0.5:5432'))
"`,
    output: [
      "10.0.0.5",
      "['10.0.0.5']",
    ],
  },
  {
    id: "quantifiers",
    label: "quantifiers",
    color: "#f0ab48",
    filename: "terminal",
    role: "Quantifiers (* + ? {n,m}) say how many times the previous piece repeats. By default they are greedy (take as much as possible); a trailing ? makes them lazy (take as little as possible). That matters when the text could match in more than one way.",
    attrs: [
      { k: "*", v: "Zero or more. Greedy — matches as much as possible" },
      { k: "+", v: "One or more (ERE / \\+ in BRE)" },
      { k: "?", v: "Zero or one — makes the preceding element optional" },
      { k: "{n}", v: "Exactly n repetitions" },
      { k: "{n,m}", v: "Between n and m repetitions (inclusive)" },
      { k: "{n,}", v: "At least n repetitions" },
      { k: "*? +? ??", v: "Lazy quantifiers — match as little as possible. ERE/PCRE only" },
    ],
    linksLabel: "used with",
    links: ["character-classes", "groups", "anchors"],
    code: String.raw`# One or more digits
grep -E "[0-9]+" app.log

# Exactly 3 digits
grep -E "\b[0-9]{3}\b" app.log

# Optional 's' — match both 'color' and 'colour'
grep -E "colou?r" dictionary.txt

# Semver: 1.2.3 or 1.2.3-beta.1
grep -E "v[0-9]+\.[0-9]+\.[0-9]+(-[a-z0-9.]+)?" versions.txt

# Greedy vs lazy (Python / PCRE)
python3 -c "
import re
html = '<b>bold</b> and <i>italic</i>'
print('greedy:', re.findall(r'<.+>',  html))   # one big match
print('lazy:',   re.findall(r'<.+?>', html))   # each tag
"`,
    output: [
      "greedy: ['<b>bold</b> and <i>italic</i>']",
      "lazy:   ['<b>', '</b>', '<i>', '</i>']",
    ],
  },
  {
    id: "anchors",
    label: "anchors & boundaries",
    color: "#e5c07b",
    filename: "terminal",
    role: "Anchors match a position, not a character: ^ and $ are line (or string) ends; \\b is a word boundary. They stop the pattern from matching only part of a longer word or line.",
    attrs: [
      { k: "^", v: "Start of string. In multiline mode, start of each line" },
      { k: "$", v: "End of string. In multiline mode, end of each line" },
      { k: "\\b", v: "Word boundary — transition between \\w and \\W (zero-width)" },
      { k: "\\B", v: "Non-word boundary — position NOT at a word edge" },
      { k: "\\A", v: "Absolute start of string — unaffected by multiline mode (PCRE/Python)" },
      { k: "\\Z", v: "Absolute end of string (PCRE/Python)" },
      { k: "(?m)", v: "Inline multiline flag — ^ and $ match at each newline boundary" },
    ],
    linksLabel: "used with",
    links: ["literals", "quantifiers", "groups"],
    code: String.raw`# Only lines starting with a date
grep "^2026-" app.log

# Lines ending with a status code
grep -E "[0-9]{3}$" access.log

# Whole-word match — 'error' not 'errors'
grep -w "error" app.log
grep -E "\berror\b" app.log     # equivalent

# Multiline in Python
python3 -c "
import re
text = 'line1\nERROR line2\nline3'
print(re.findall(r'^ERROR', text, re.MULTILINE))
"

# sed: only substitute at the start of a line
sed 's/^#/\/\//' script.py      # convert Python comments to JS

# awk: match start-of-field
awk -F, '\$1 ~ /^alice/' employees.csv`,
    output: [
      "['ERROR']",
      "alice,engineering,92000,senior",
    ],
  },
  {
    id: "groups",
    label: "groups & references",
    color: "#c792ea",
    filename: "terminal",
    role: "Parentheses () capture text so you can reuse it as \\1, \\2 in the same pattern or in a replacement. Use (?:...) when you only need grouping, not a capture. Some engines also support named groups (?P<name>...).",
    attrs: [
      { k: "(abc)", v: "Capturing group — stores the match as \\1 (in pattern) or $1 (in replacement)" },
      { k: "(?:abc)", v: "Non-capturing group — groups for quantifier/alternation, no capture stored" },
      { k: "(?P<n>abc)", v: "Named capture group — reference as (?P=n) or in Python as m.group('n')" },
      { k: "\\1 \\2", v: "Back-reference in pattern — must match the same text as group 1/2" },
      { k: "$1 $2", v: "Back-reference in replacement string (sed -E, Python re.sub, JS replace)" },
      { k: "(?=abc)", v: "Positive lookahead — match position followed by abc, without consuming" },
      { k: "(?!abc)", v: "Negative lookahead — match position NOT followed by abc" },
    ],
    linksLabel: "used with",
    links: ["quantifiers", "anchors", "flavors"],
    code: String.raw`# Capture and back-reference in sed
# Swap day and month in DD-MM-YYYY
echo "15-03-2026" | sed -E 's/([0-9]{2})-([0-9]{2})-([0-9]{4})/\3-\2-\1/'

# Named groups in Python
python3 -c "
import re
m = re.search(
  r'(?P<year>\d{4})-(?P<month>\d{2})-(?P<day>\d{2})',
  '2026-03-15 10:43:11 ERROR'
)
print(m.group('year'), m.group('month'), m.group('day'))
"

# Non-capturing group for alternation
grep -E "(?:ERROR|WARN): " app.log

# Lookahead: digits followed by 'ms' but don't capture 'ms'
grep -E "[0-9]+(?=ms)" access.log

# Negative lookahead: 'GET' not followed by '/health'
grep -P "GET(?!/health)" access.log`,
    output: [
      "2026-15-03",
      "2026 03 15",
    ],
  },
  {
    id: "flavors",
    label: "regex flavors",
    color: "#e06c75",
    filename: "terminal",
    role: "Three common flavors: BRE (default in grep/sed; many metacharacters need backslashes), ERE (grep -E, sed -E; cleaner + ? | ()), and PCRE (grep -P, Python, JS; extras like lookaheads and \\d). Same ideas, different punctuation.",
    attrs: [
      { k: "BRE", v: "Basic RE — POSIX default. + ? | () require backslash: \\+ \\? \\| \\(\\)" },
      { k: "ERE", v: "Extended RE — grep -E, sed -E, awk. + ? | () work without backslash" },
      { k: "PCRE", v: "Perl Compatible — Python re, JS RegExp, grep -P. Adds \\d \\w \\s, lookaheads, named groups" },
      { k: "grep -E", v: "Same as egrep. ERE syntax. No lookaheads" },
      { k: "grep -P", v: "PCRE mode. Full lookahead/lookbehind, \\d \\w \\s shorthand" },
      { k: "awk", v: "ERE by default. No lookaheads. \\y for word boundary on some implementations" },
      { k: "sed -E", v: "ERE. No lookaheads. Back-references in replacement use \\1 not $1" },
    ],
    linksLabel: "affects",
    links: ["groups", "character-classes", "tools"],
    code: String.raw`# BRE: groups and + need backslash
grep '\([0-9]\{1,3\}\.\)\{3\}[0-9]\{1,3\}' file

# ERE: cleaner syntax
grep -E '([0-9]{1,3}\.){3}[0-9]{1,3}' file

# PCRE: shorthand classes and lookaheads
grep -P '\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}' file
grep -P '(?<=ERROR ).+' app.log    # lookbehind

# JavaScript (PCRE-like)
# /pattern/flags — compiled at parse time
const re = /v(\d+)\.(\d+)\.(\d+)/;
re.exec("v1.4.2");  // ["v1.4.2","1","4","2"]

# Python re module
import re
re.compile(r'\b[A-Z]{2,}\b', re.IGNORECASE)
re.findall(r'(\w+)=(\w+)', 'a=1 b=2')  # [('a','1'),('b','2')]`,
    output: [
      "10.0.0.5",
      "['ERROR Failed to reach upstream']",
      "[('a', '1'), ('b', '2')]",
    ],
  },
  {
    id: "tools",
    label: "regex in tools",
    color: "#56b6c2",
    filename: "terminal",
    role: "One idea—extract a version string—shown across grep, sed, awk, Python, and GitLab CI. Compare the snippets to see how each tool quotes patterns and which flavor it uses.",
    attrs: [
      { k: "grep -E", v: "Filter lines. Exit code 0 = match found. Use -o to print only the match" },
      { k: "sed -E 's///'", v: "Substitute matches in a stream. \\1 for back-ref in replacement" },
      { k: "awk ~ /pat/", v: "Pattern test on a field: $2 ~ /regex/ runs the action if field 2 matches" },
      { k: "git grep", v: "Runs grep across the entire git tree — respects .gitignore" },
      { k: "Python re", v: "re.search (first match), re.findall (all matches), re.sub (replace)" },
      { k: "GitLab =~", v: "CI rule expression: if: '$CI_COMMIT_TAG =~ /^v\\d+/' — PCRE syntax" },
    ],
    linksLabel: "applies to",
    links: ["flavors", "groups", "anchors"],
    code: String.raw`# ── The same task: extract version from a string ──

# grep -o: print only the match
echo "release v1.4.2 deployed" | grep -oE "v[0-9]+\.[0-9]+\.[0-9]+"

# sed: extract with back-reference
echo "release v1.4.2 deployed" | sed -E 's/.*( v[0-9]+\.[0-9]+\.[0-9]+).*/\1/'

# awk: match and print a field
echo "release v1.4.2 deployed" | awk 'match($0, /v[0-9]+\.[0-9]+\.[0-9]+/) {
  print substr($0, RSTART, RLENGTH)
}'

# Python
python3 -c "
import re
m = re.search(r'v\d+\.\d+\.\d+', 'release v1.4.2 deployed')
print(m.group() if m else 'no match')
"

# GitLab CI rule
# if: '$CI_COMMIT_TAG =~ /^v[0-9]+\.[0-9]+\.[0-9]+$/'`,
    output: [
      "v1.4.2",
      "v1.4.2",
      "v1.4.2",
      "v1.4.2",
    ],
  },
];

const FLOW_ORDER = ["literals", "character-classes", "quantifiers", "anchors", "groups", "flavors", "tools"];

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default function RegexExplorer() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("literals");
  const [page, setPage] = useState("explorer");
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
          background: transparent; transition: opacity .15s;
          display: inline-block; line-height: 1.6;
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
          border-radius: 10px; padding: 12px 14px; cursor: pointer;
          transition: border-color .15s;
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
        mark { background: transparent; }

        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

        input:focus { outline: none; }

        @media (max-width: 700px) {
          .two-col  { grid-template-columns: 1fr !important; }
          .grid-3   { grid-template-columns: 1fr !important; }
          .hero-pad { padding: 2.5rem 0 2rem !important; }
          .page-pad { padding: 0 1rem 4rem !important; }
        }
      `}</style>

      <div style={{ background: T.bg, color: T.text, fontFamily: T.sans, fontSize: 15, lineHeight: 1.6, minHeight: "100vh" }}>
        <div className="page-pad" style={{ maxWidth: 1060, margin: "0 auto", padding: "0 2rem 6rem" }}>

          {/* ── Hero ── */}
          <header className="hero-pad" style={{ padding: "4rem 0 3rem", borderBottom: `1px solid ${T.border}`, marginBottom: "3rem" }}>
            <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="back-link" onClick={() => navigate("/")}>← home</button>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.border2 }}>/</span>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: "#f0ab48" }}>regex</span>
            </div>

            <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "#f0ab48", marginBottom: "1rem" }}>
              Bash · Text Processing · Regular Expressions
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.8rem)", fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "0.8rem" }}>
              <span style={{ color: "#f0ab48" }}>regex</span> explorer
            </h1>
            <p style={{ fontSize: "1rem", color: T.muted, maxWidth: "60ch", fontWeight: 300 }}>
              Literals, classes, quantifiers, anchors, groups, and flavors — with a live tester and real-world patterns used across grep, sed, awk, Python, and GitLab CI.
            </p>

            <div style={{ display: "flex", gap: 8, marginTop: "1.5rem" }}>
              <button className="nav-tab" onClick={() => setPage("explorer")}
                style={page === "explorer" ? { background: "rgba(240,171,72,0.12)", borderColor: "#f0ab48", color: "#f0ab48" } : {}}>
                concepts
              </button>
              <button className="nav-tab" onClick={() => setPage("demo")}
                style={page === "demo" ? { background: "rgba(240,171,72,0.12)", borderColor: "#f0ab48", color: "#f0ab48" } : {}}>
                live tester
              </button>
            </div>
          </header>

          {/* ══════════════════════ DEMO PAGE ══════════════════════ */}
          {page === "demo" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <div style={{ marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.4rem" }}>Interactive regex tester</h2>
                <p style={{ color: T.muted, fontSize: "0.9rem", fontWeight: 300 }}>
                  Type a pattern, toggle flags, and see matches highlight in real time. Select a preset to explore common patterns, or write your own.
                </p>
              </div>
              <LiveTester />

              {/* cheat sheet */}
              <div style={{ marginTop: 24 }}>
                <div className="prose-eyebrow" style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
                  quick reference
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
                  {[
                    { token: ".", desc: "Any character (not newline)" },
                    { token: "\\d", desc: "Digit [0-9]" },
                    { token: "\\w", desc: "Word char [a-zA-Z0-9_]" },
                    { token: "\\s", desc: "Whitespace" },
                    { token: "\\b", desc: "Word boundary" },
                    { token: "*", desc: "Zero or more (greedy)" },
                    { token: "+", desc: "One or more (greedy)" },
                    { token: "?", desc: "Zero or one (optional)" },
                    { token: "{n,m}", desc: "Between n and m times" },
                    { token: "*?", desc: "Zero or more (lazy)" },
                    { token: "(abc)", desc: "Capturing group" },
                    { token: "(?:abc)", desc: "Non-capturing group" },
                    { token: "(?=abc)", desc: "Positive lookahead" },
                    { token: "(?!abc)", desc: "Negative lookahead" },
                    { token: "^", desc: "Start of string/line" },
                    { token: "$", desc: "End of string/line" },
                  ].map(item => (
                    <div key={item.token}
                      style={{ background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 8, padding: "8px 12px", display: "flex", gap: 10, alignItems: "center", transition: "border-color .15s", cursor: "pointer" }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = "#f0ab48"}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                      onClick={() => { setPage("demo"); /* already on demo */ }}
                    >
                      <code style={{ fontFamily: T.mono, fontSize: 12, color: "#f0ab48", background: "#f0ab4812", padding: "2px 6px", borderRadius: 4, flexShrink: 0 }}>{item.token}</code>
                      <span style={{ fontSize: "0.78rem", color: T.muted, fontWeight: 300 }}>{item.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ CONCEPTS PAGE ══════════════════════ */}
          {page === "explorer" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden" }}>
                {/* titlebar */}
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 16px", background: T.surface2, borderBottom: `1px solid ${T.border}` }}>
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
                  <span style={{ fontFamily: T.mono, fontSize: "0.68rem", color: T.muted, marginLeft: 4 }}>
                    regex_explorer — click a concept to explore
                  </span>
                </div>

                <div style={{ padding: 20 }}>
                  {/* selector */}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
                    {SECTIONS.map(s => (
                      <button key={s.id} className="blk-btn" onClick={() => setActiveId(s.id)}
                        style={activeId === s.id ? { background: `${s.color}26`, borderColor: s.color, color: s.color } : {}}>
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {/* two-column */}
                  <div className="two-col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, alignItems: "start" }}>
                    {/* info card */}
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
                              <code style={{ fontFamily: T.mono, color: "#f0ab48", background: "#f0ab4812", padding: "1px 6px", borderRadius: 3, minWidth: 80, flexShrink: 0, fontSize: 11, alignSelf: "flex-start" }}>{a.k}</code>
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

                        {/* sample output */}
                        <div style={{ padding: "10px 12px", background: "#080a10", borderRadius: 6, border: `0.5px solid ${T.border}` }}>
                          <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
                            sample output
                          </div>
                          {active.output.map((line, i) => (
                            <div key={i} style={{
                              fontFamily: T.mono, fontSize: 11, lineHeight: 1.8,
                              color: line.startsWith("[") ? "#3ecb8a"
                                : line.startsWith("greedy") ? "#e06c75"
                                  : line.startsWith("lazy") ? "#3ecb8a"
                                    : "#7a9ec2",
                            }}>{line}</div>
                          ))}
                        </div>

                        {/* try in tester */}
                        <button
                          onClick={() => setPage("demo")}
                          style={{
                            marginTop: 10, width: "100%", padding: "7px 0",
                            fontFamily: T.mono, fontSize: 11, cursor: "pointer",
                            background: "rgba(240,171,72,0.07)",
                            border: "0.5px solid rgba(240,171,72,0.3)",
                            borderRadius: 6, color: "#f0ab48",
                            transition: "all .15s", letterSpacing: "0.04em",
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(240,171,72,0.14)"; e.currentTarget.style.borderColor = "#f0ab48"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(240,171,72,0.07)"; e.currentTarget.style.borderColor = "rgba(240,171,72,0.3)"; }}
                        >
                          test it in the live tester →
                        </button>
                      </div>
                    </div>

                    {/* code panel */}
                    <CodePanel code={active.code} filename={active.filename} tag={active.label} tagColor={active.color} />
                  </div>

                  {/* flow bar */}
                  <div style={{ marginTop: 14, padding: "12px 14px", border: `0.5px solid ${T.border}`, borderRadius: 10, background: T.surface2 }}>
                    <div style={{ fontFamily: T.mono, fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.dim, marginBottom: 9 }}>
                      complexity progression — click to jump
                    </div>
                    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 6 }}>
                      {FLOW_ORDER.map((fid, i) => {
                        const s = SECTIONS.find(x => x.id === fid);
                        const isActive = fid === activeId;
                        const isLinked = active.links.includes(fid);
                        const isDim = !isActive && !isLinked;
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
                  One syntax, every tool
                </h2>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75 }}>
                  The core concepts — literals, character classes, quantifiers, anchors, and groups — are universal. The differences between tools are mostly about which flavor they use: BRE (grep default, sed default), ERE (<code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>grep -E</code>, <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>sed -E</code>, awk), or PCRE (<code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>grep -P</code>, Python, JS, GitLab CI rules).
                </p>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75, marginTop: "0.6rem" }}>
                  In practice, default to <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>grep -E</code> and <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>sed -E</code> for shell scripts — ERE syntax is cleaner and avoids the backslash-heavy BRE notation. Reach for <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>grep -P</code> or Python when you need lookaheads, named groups, or <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>\\d \\w \\s</code> shorthand.
                </p>

                <div className="grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10, marginTop: "1.2rem" }}>
                  {SECTIONS.map(s => (
                    <div key={s.id} className="mini-card"
                      onClick={() => { setActiveId(s.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = s.color}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}>
                      <div style={{ fontFamily: T.mono, fontSize: 11, fontWeight: 500, marginBottom: 5, color: s.color }}>{s.label}</div>
                      <p style={{ fontSize: "0.8rem", color: T.muted, fontWeight: 300, lineHeight: 1.5 }}>
                        {s.role.length > 90 ? s.role.slice(0, 90) + "…" : s.role}
                      </p>
                    </div>
                  ))}
                </div>

                {/* related guides */}
                <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: `1px solid ${T.border}` }}>
                  <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, marginBottom: "0.9rem" }}>
                    Related guides
                  </div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {[
                      { icon: "#!", color: "#7896f5", label: "bash concepts →", sub: "Regex used in conditionals and parameter expansion", to: "/bash" },
                      { icon: "|", color: "#3ecb8a", label: "grep explorer →", sub: "grep -E and grep -P use regex to filter lines", to: "/grep" },
                      { icon: "sa", color: "#c792ea", label: "sed & awk →", sub: "sed s/// and awk ~ use regex for transforms", to: "/sed-awk" },
                      { icon: "git", color: "#f0ab48", label: "git explorer →", sub: "git log --grep and pathspec matching", to: "/git" },
                      { icon: "ci", color: "#e8663d", label: ".gitlab-ci.yml →", sub: "=~ operator in CI rules uses PCRE regex", to: "/gitlab-ci" },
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

                {/* back link */}
                <div style={{ marginTop: "3rem", paddingTop: "2rem", borderTop: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <button type="button" className="back-link" onClick={() => navigate("/")}>← back to home</button>
                  <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.08em" }}>bash · text processing · regex</div>
                </div>
              </section>
            </div>
          )}

        </div>
      </div>
    </>
  );
}
