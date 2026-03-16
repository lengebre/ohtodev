import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

/* ─────────────────────────────────────────────────────────────────────────────
   DESIGN TOKENS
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
   SYNTAX HIGHLIGHTER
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
};

const MASTER_RE = /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\$\(\([^)]*\)\)|\$\([^)]*\)|\$\{[^}]*\}|\$[\w@#?*!-]+|(-[a-zA-Z0-9]+(?=\s|$|\|))|\b(\d+)\b|\b(sed|awk|grep|cat|echo|printf|cut|sort|uniq|wc|head|tail|tr|paste|join|find|xargs|read|if|then|else|fi|for|do|done|while|in|exit|local|set|export|BEGIN|END|print|printf|getline|next|sub|gsub|match|split|sprintf|length|NR|NF|FS|OFS|RS|ORS|FILENAME)\b/g;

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
    if      (m[1])                     { color = SYN.comment; italic = true; }
    else if (m[2])                     { color = SYN.string; }
    else if (tok.startsWith("$"))      { color = SYN.varcolor; }
    else if (m[3])                     { color = SYN.flag; }
    else if (m[4] !== undefined)       { color = SYN.num; }
    else if (m[5])                     {
      // awk built-ins get a different color from shell keywords
      const awkBuiltins = new Set(["BEGIN","END","print","printf","getline","next","sub","gsub","match","split","sprintf","length","NR","NF","FS","OFS","RS","ORS","FILENAME"]);
      color = awkBuiltins.has(tok) ? SYN.regex : SYN.keyword;
    }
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
   LIVE DEMO — interactive sed / awk playground
───────────────────────────────────────────────────────────────────────────── */
const DEMO_INPUT = `name,dept,salary,level
alice,engineering,92000,senior
bob,engineering,78000,mid
carol,product,105000,senior
dave,product,68000,junior
eve,engineering,115000,staff
frank,design,72000,mid
grace,product,88000,senior
henry,design,59000,junior
iris,engineering,98000,senior`;

const PRESETS = [
  {
    id: "sed-sub",
    tool: "sed",
    label: "sed substitute",
    color: "#e06c75",
    cmd: `sed 's/engineering/eng/g'`,
    desc: "Replace every occurrence of 'engineering' with 'eng' on every line. The g flag means global — without it only the first match per line is replaced.",
    run: (lines) => lines.map(l => l.replace(/engineering/g, "eng")),
  },
  {
    id: "sed-delete",
    tool: "sed",
    label: "sed delete lines",
    color: "#e06c75",
    cmd: `sed '/junior/d'`,
    desc: "Delete every line that matches the pattern. The d command removes the line entirely from the output stream.",
    run: (lines) => lines.filter(l => !/junior/.test(l)),
  },
  {
    id: "sed-range",
    tool: "sed",
    label: "sed line range",
    color: "#e06c75",
    cmd: `sed -n '2,5p'`,
    desc: "Print only lines 2 through 5. -n suppresses default output; p prints the addressed lines. Combine address ranges with any sed command.",
    run: (lines) => lines.slice(1, 5),
  },
  {
    id: "sed-insert",
    tool: "sed",
    label: "sed insert header",
    color: "#e06c75",
    cmd: `sed '1i\\# Employee Report'`,
    desc: "Insert a line before line 1. i\\ inserts before the address; a\\ appends after. Use 1i for file headers.",
    run: (lines) => ["# Employee Report", ...lines],
  },
  {
    id: "awk-field",
    tool: "awk",
    label: "awk print fields",
    color: "#56b6c2",
    cmd: `awk -F, '{print $1, $3}'`,
    desc: "Set the field separator to comma (-F,) and print field 1 (name) and field 3 (salary). awk splits each line into $1..$NF automatically.",
    run: (lines) => lines.map(l => { const f = l.split(","); return f[0] + " " + (f[2] || ""); }),
  },
  {
    id: "awk-filter",
    tool: "awk",
    label: "awk filter rows",
    color: "#56b6c2",
    cmd: `awk -F, '$3 > 90000'`,
    desc: "Print lines where field 3 (salary) is greater than 90000. awk evaluates the condition and prints the full line if true — no action block needed.",
    run: (lines) => lines.filter((l, i) => { if (i === 0) return true; const f = l.split(","); return parseInt(f[2]) > 90000; }),
  },
  {
    id: "awk-sum",
    tool: "awk",
    label: "awk sum + average",
    color: "#56b6c2",
    cmd: `awk -F, 'NR>1{sum+=$3; n++} END{print "avg:", sum/n}'`,
    desc: "Skip the header (NR>1), accumulate salary into sum and count into n, then print the average in END. NR is the current record number.",
    run: (lines) => {
      let sum = 0, n = 0;
      lines.slice(1).forEach(l => { const v = parseInt(l.split(",")[2]); if (!isNaN(v)) { sum += v; n++; } });
      return [`avg: ${Math.round(sum / n)}`];
    },
  },
  {
    id: "awk-group",
    tool: "awk",
    label: "awk group by dept",
    color: "#56b6c2",
    cmd: `awk -F, 'NR>1{dept[$2]+=$3; count[$2]++} END{for(d in dept) print d, dept[d]/count[d]}'`,
    desc: "Use associative arrays (dept[], count[]) keyed by department name to accumulate totals, then iterate the array in END to print per-department averages.",
    run: (lines) => {
      const dept = {}, count = {};
      lines.slice(1).forEach(l => {
        const f = l.split(",");
        dept[f[1]] = (dept[f[1]] || 0) + parseInt(f[2]);
        count[f[1]] = (count[f[1]] || 0) + 1;
      });
      return Object.entries(dept).map(([d, s]) => `${d} ${Math.round(s / count[d])}`);
    },
  },
];

function LiveDemo() {
  const [presetId, setPresetId] = useState("sed-sub");
  const preset = PRESETS.find(p => p.id === presetId);
  const inputLines = DEMO_INPUT.split("\n");
  const outputLines = preset.run(inputLines);

  const sedPresets = PRESETS.filter(p => p.tool === "sed");
  const awkPresets = PRESETS.filter(p => p.tool === "awk");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

      {/* selector row */}
      <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>live demo — employees.csv</span>
          <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: `0.5px solid ${preset.color}`, color: preset.color, background: `${preset.color}1e` }}>interactive</span>
        </div>
        <div style={{ padding: "10px 12px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          {/* sed group */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            <span style={{ fontFamily: T.mono, fontSize: 10, color: "#e06c75", minWidth: 28 }}>sed</span>
            {sedPresets.map(p => (
              <button key={p.id} onClick={() => setPresetId(p.id)} style={{
                fontFamily: T.mono, fontSize: 11, padding: "4px 10px", borderRadius: 5,
                border: `0.5px solid ${presetId === p.id ? "#e06c75" : T.border2}`,
                background: presetId === p.id ? "#e06c7526" : "transparent",
                color: presetId === p.id ? "#e06c75" : T.muted,
                cursor: "pointer", transition: "all .15s",
              }}>{p.label}</button>
            ))}
          </div>
          {/* awk group */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontFamily: T.mono, fontSize: 10, color: "#56b6c2", minWidth: 28 }}>awk</span>
            {awkPresets.map(p => (
              <button key={p.id} onClick={() => setPresetId(p.id)} style={{
                fontFamily: T.mono, fontSize: 11, padding: "4px 10px", borderRadius: 5,
                border: `0.5px solid ${presetId === p.id ? "#56b6c2" : T.border2}`,
                background: presetId === p.id ? "#56b6c226" : "transparent",
                color: presetId === p.id ? "#56b6c2" : T.muted,
                cursor: "pointer", transition: "all .15s",
              }}>{p.label}</button>
            ))}
          </div>
        </div>

        {/* command + description */}
        <div style={{ padding: "8px 14px", borderBottom: `0.5px solid ${T.border}`, background: "#07090d", fontFamily: T.mono, fontSize: 12 }}>
          <span style={{ color: T.dim }}>$ </span>
          <span style={{ color: SYN.keyword }}>{preset.tool} </span>
          <span style={{ color: SYN.plain }}>{preset.cmd.replace(/^(sed|awk)\s/, "")}</span>
          <span style={{ color: T.dim }}> employees.csv</span>
        </div>
        <div style={{ padding: "8px 14px", borderBottom: `0.5px solid ${T.border}`, fontSize: 12, color: T.muted, lineHeight: 1.6 }}>
          {preset.desc}
        </div>

        {/* input / output side by side */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0 }}>
          {/* input */}
          <div style={{ borderRight: `0.5px solid ${T.border}` }}>
            <div style={{ padding: "6px 14px", borderBottom: `0.5px solid ${T.border}`, fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase" }}>
              input
            </div>
            <div style={{ padding: "10px 14px", maxHeight: 220, overflowY: "auto" }}>
              {inputLines.map((line, i) => (
                <div key={i} style={{ fontFamily: T.mono, fontSize: 11, lineHeight: 1.85, color: SYN.plain }}>{line}</div>
              ))}
            </div>
          </div>
          {/* output */}
          <div>
            <div style={{ padding: "6px 14px", borderBottom: `0.5px solid ${T.border}`, fontFamily: T.mono, fontSize: 10, color: preset.color, letterSpacing: "0.1em", textTransform: "uppercase" }}>
              output
            </div>
            <div style={{ padding: "10px 14px", maxHeight: 220, overflowY: "auto" }}>
              {outputLines.map((line, i) => (
                <div key={i} style={{ fontFamily: T.mono, fontSize: 11, lineHeight: 1.85, color: preset.color === "#56b6c2" ? "#7a9ec2" : SYN.plain }}>{line}</div>
              ))}
            </div>
          </div>
        </div>

        {/* footer stat */}
        <div style={{ padding: "6px 14px", borderTop: `0.5px solid ${T.border}`, fontFamily: T.mono, fontSize: 10, color: T.dim, background: T.surface2 }}>
          {inputLines.length} lines in → {outputLines.length} lines out
        </div>
      </div>

    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   DATA
───────────────────────────────────────────────────────────────────────────── */
const SECTIONS = [
  {
    id: "sed-basics",
    label: "sed basics",
    color: "#e06c75",
    filename: "terminal",
    role: "sed (stream editor) reads lines from a file or stdin, runs editing commands on each line, and prints to stdout. It does not change files on disk unless you pass -i. By default every line is printed; commands can delete, substitute, or insert text.",
    attrs: [
      { k: "sed 'cmd' file",  v: "Apply cmd to every line of file and print to stdout" },
      { k: "-n",              v: "Suppress default output — only print lines explicitly addressed with p" },
      { k: "-i",              v: "Edit file in-place. Use -i.bak on macOS to also create a backup" },
      { k: "-e 'cmd'",        v: "Chain multiple commands: sed -e 'cmd1' -e 'cmd2'" },
      { k: "-f script.sed",   v: "Read commands from a file — useful for complex multi-line sed programs" },
      { k: "address",         v: "A line number, regex /pat/, or range 2,5 that scopes which lines a command applies to" },
    ],
    linksLabel: "leads to",
    links: ["sed-substitute", "sed-advanced", "awk-basics"],
    code: `# Print only lines 3 to 6
sed -n '3,6p' employees.csv

# Delete blank lines
sed '/^$/d' report.txt

# Print lines matching a pattern
sed -n '/senior/p' employees.csv

# Edit in-place (Linux)
sed -i 's/foo/bar/g' config.txt

# Edit in-place (macOS — requires backup extension)
sed -i '' 's/foo/bar/g' config.txt

# Chain two commands
sed -e 's/senior/Sr/g' -e 's/junior/Jr/g' employees.csv

# Read commands from a file
sed -f transforms.sed employees.csv`,
    output: [
      "alice,engineering,92000,senior",
      "bob,engineering,78000,mid",
      "carol,product,105000,senior",
      "dave,product,68000,junior",
    ],
  },
  {
    id: "sed-substitute",
    label: "sed substitute",
    color: "#e06c75",
    filename: "terminal",
    role: "The s command substitutes text: s/pattern/replacement/flags. The pattern is a BRE by default; use sed -E for extended regex. In the replacement, \\1 and \\2 insert what the first and second capture groups matched.",
    attrs: [
      { k: "s/pat/rep/",    v: "Replace the first match per line" },
      { k: "s/pat/rep/g",   v: "Global — replace all matches on each line" },
      { k: "s/pat/rep/i",   v: "Case-insensitive match (GNU sed; not POSIX)" },
      { k: "s/pat/rep/2",   v: "Replace only the 2nd occurrence on each line" },
      { k: "\\1 \\2",       v: "Back-references to capture groups (groups use \\( \\) in BRE, () in ERE)" },
      { k: "&",             v: "In the replacement, & expands to the entire matched text" },
      { k: "delimiter",     v: "Any character can be the delimiter: s|/path/a|/path/b| avoids escaping slashes" },
    ],
    linksLabel: "used with",
    links: ["sed-basics", "sed-advanced", "awk-fields"],
    code: String.raw`# Basic replacement
sed 's/engineering/eng/' employees.csv

# Global replacement (all occurrences per line)
sed 's/,/\t/g' employees.csv

# Use & to wrap the match
sed 's/[0-9]*/[&]/g' employees.csv

# Back-reference: swap first two CSV fields
sed 's/\([^,]*\),\([^,]*\)/\2,\1/' employees.csv

# ERE back-reference (cleaner syntax)
sed -E 's/([^,]*),([^,]*)/\2,\1/' employees.csv

# Change delimiter to avoid escaping
sed 's|/old/path|/new/path|g' config.txt

# Only replace on lines matching a pattern
sed '/senior/s/,/ | /g' employees.csv

# Strip trailing whitespace
sed 's/[[:space:]]*$//' report.txt`,
    output: [
      "name,dept,salary,level",
      "alice,eng,92000,senior",
      "bob,eng,78000,mid",
      "carol,product,105000,senior",
    ],
  },
  {
    id: "sed-advanced",
    label: "sed advanced",
    color: "#e06c75",
    filename: "terminal",
    role: "Beyond s///, sed can insert, append, delete, transliterate (y///), and copy lines to a hold buffer for multi-line edits. That covers most stream editing without reaching for awk or a full script.",
    attrs: [
      { k: "d",        v: "Delete the current line from the output stream" },
      { k: "p",        v: "Print the current line (typically combined with -n)" },
      { k: "i\\text",  v: "Insert text before the addressed line" },
      { k: "a\\text",  v: "Append text after the addressed line" },
      { k: "c\\text",  v: "Replace the addressed line entirely with text" },
      { k: "y/ab/AB/", v: "Transliterate characters — replace a→A and b→B (like tr)" },
      { k: "h H g G",  v: "Hold space commands: h copies pattern→hold, g copies hold→pattern, H/G append" },
    ],
    linksLabel: "used with",
    links: ["sed-basics", "sed-substitute", "awk-basics"],
    code: String.raw`# Delete comment lines and blank lines
sed -e '/^#/d' -e '/^$/d' config.ini

# Insert a header before line 1
sed '1i\# Generated on 2026-03-15' report.csv

# Append a footer after the last line
sed '$a\# End of report' report.csv

# Replace entire line matching pattern
sed '/TODO/c\# FIXED' code.sh

# Transliterate: uppercase to lowercase
sed 'y/ABCDEFGHIJKLMNOPQRSTUVWXYZ/abcdefghijklmnopqrstuvwxyz/' file.txt

# Print lines between two patterns (inclusive)
sed -n '/START/,/END/p' log.txt

# Double-space a file (append blank line after each line)
sed 'G' file.txt

# Delete duplicate blank lines
sed '/^$/{ N; /^\n$/d }' file.txt`,
    output: [
      "# Generated on 2026-03-15",
      "name,dept,salary,level",
      "alice,engineering,92000,senior",
      "# End of report",
    ],
  },
  {
    id: "awk-basics",
    label: "awk basics",
    color: "#56b6c2",
    filename: "terminal",
    role: "awk reads input line by line and splits each line into fields ($1, $2, …). A program is pattern { action } rules: when the pattern matches the line, awk runs the action. Omit the pattern to run the action on every line.",
    attrs: [
      { k: "pattern { action }", v: "Core structure. Pattern can be a regex, expression, or BEGIN/END" },
      { k: "BEGIN { }",          v: "Runs once before any input is read — use for initialization and headers" },
      { k: "END { }",            v: "Runs once after all input is processed — use for summaries and totals" },
      { k: "NR",                 v: "Number of Records — the current line number across all files" },
      { k: "NF",                 v: "Number of Fields on the current line" },
      { k: "-F sep",             v: "Set the field separator. Accepts a string or regex: -F'[,:]'" },
      { k: "-v var=val",         v: "Pass a shell variable into awk: awk -v threshold=90000" },
    ],
    linksLabel: "leads to",
    links: ["awk-fields", "awk-patterns", "awk-programs"],
    code: `# Print the whole line (default action)
awk '{ print }' employees.csv

# Print line numbers and lines
awk '{ print NR, $0 }' employees.csv

# Print only lines with more than 3 fields
awk 'NF > 3' employees.csv

# Run a BEGIN block for a header
awk 'BEGIN { print "=== Report ===" } { print }' employees.csv

# Pass a shell variable into awk
THRESHOLD=90000
awk -v thresh="$THRESHOLD" -F, '$3 > thresh' employees.csv

# Count total lines processed
awk 'END { print NR, "lines" }' employees.csv

# Process multiple files — NR tracks across all
awk 'FNR==1 { print "File:", FILENAME }' *.csv`,
    output: [
      "=== Report ===",
      "name,dept,salary,level",
      "alice,engineering,92000,senior",
      "carol,product,105000,senior",
      "eve,engineering,115000,staff",
      "iris,engineering,98000,senior",
    ],
  },
  {
    id: "awk-fields",
    label: "awk fields",
    color: "#56b6c2",
    filename: "terminal",
    role: "Field splitting is awk's main strength: $0 is the full line; $1 through $NF are columns (NF = field count). Change a field and awk rebuilds the line using OFS as the separator—ideal for CSV, TSV, and columnar logs.",
    attrs: [
      { k: "$1 .. $NF",   v: "Individual fields. $0 is the entire record" },
      { k: "FS",          v: "Field separator — default is whitespace. Set with -F or in BEGIN { FS=\",\" }" },
      { k: "OFS",         v: "Output field separator — used when awk rebuilds $0 after a field assignment" },
      { k: "$1 = val",    v: "Assign to a field — triggers $0 reconstruction using OFS" },
      { k: "$(NF)",       v: "Last field. $(NF-1) is second-to-last" },
      { k: "NF--",        v: "Remove the last field by decrementing NF — awk rebuilds $0 without it" },
    ],
    linksLabel: "used with",
    links: ["awk-basics", "awk-patterns", "awk-programs"],
    code: `# Print name and salary only
awk -F, '{ print $1, $3 }' employees.csv

# Print last field of every line
awk -F, '{ print $NF }' employees.csv

# Reorder fields: dept, name, salary
awk -F, 'BEGIN { OFS="," } { print $2, $1, $3 }' employees.csv

# Add a computed field
awk -F, 'BEGIN { OFS="," } NR>1 {
  bonus = $3 * 0.1
  print $1, $2, $3, bonus
}' employees.csv

# Replace a field value
awk -F, 'BEGIN { OFS="," } $4=="senior" { $4="Sr" } { print }' employees.csv

# Remove the last field
awk -F, 'BEGIN { OFS="," } { NF--; print }' employees.csv

# Print lines where field count != 4
awk -F, 'NF != 4 { print NR": "$0 }' employees.csv`,
    output: [
      "name salary",
      "alice 92000",
      "bob 78000",
      "carol 105000",
      "dave 68000",
    ],
  },
  {
    id: "awk-patterns",
    label: "awk patterns",
    color: "#56b6c2",
    filename: "terminal",
    role: "A pattern decides whether the action runs on the current line: a regex, a test on $2, a range between two patterns, or BEGIN/END for setup and totals. You can list several pattern { action } blocks; every matching rule runs.",
    attrs: [
      { k: "/regex/",         v: "Match lines where $0 contains the pattern" },
      { k: "$2 ~ /regex/",    v: "Match lines where field 2 matches the pattern. !~ for negation" },
      { k: "expr1, expr2",    v: "Range pattern — activates on expr1, deactivates after expr2 (inclusive)" },
      { k: "NR==1",           v: "Match only line 1 — useful to skip or process headers" },
      { k: "NR%2==0",         v: "Match every even-numbered line" },
      { k: "$3+0 > 90000",    v: "Numeric comparison — +0 coerces a field to a number" },
    ],
    linksLabel: "used with",
    links: ["awk-basics", "awk-fields", "awk-programs"],
    code: `# Regex pattern — match lines containing "senior"
awk '/senior/' employees.csv

# Field regex — dept field matches engineering
awk -F, '$2 ~ /engineering/' employees.csv

# Negation — exclude product department
awk -F, '$2 !~ /product/' employees.csv

# Numeric comparison — salary over 90k
awk -F, '$3+0 > 90000' employees.csv

# Range pattern — lines between START and END markers
awk '/BEGIN_SECTION/,/END_SECTION/' report.txt

# Skip header, process rest
awk -F, 'NR > 1 { print $1, $3 }' employees.csv

# Multiple rules — each runs independently
awk -F, '
  /senior/ { print "S:", $1 }
  $3+0 > 100000 { print "H:", $1, $3 }
' employees.csv`,
    output: [
      "S: alice",
      "S: carol",
      "H: carol 105000",
      "S: eve",
      "H: eve 115000",
      "S: grace",
      "S: iris",
    ],
  },
  {
    id: "awk-programs",
    label: "awk programs",
    color: "#56b6c2",
    filename: "report.awk",
    role: "Longer logic belongs in a .awk file with #!/usr/bin/awk -f. awk adds associative arrays, user-defined functions, and helpers like sub, gsub, split, and sprintf—enough for reports and aggregations without another language.",
    attrs: [
      { k: "arrays",       v: "Associative — any string key. No declaration needed: arr[key] += val" },
      { k: "sub/gsub",     v: "sub(pat, rep) replaces first match in $0; gsub replaces all. Both return count" },
      { k: "split",        v: "split(str, arr, sep) splits str into arr[1]..arr[n] and returns n" },
      { k: "sprintf",      v: "Returns a formatted string — same format verbs as printf" },
      { k: "function",     v: "function name(args) { body } — user-defined functions at the top level" },
      { k: "getline",      v: "Read the next line inside an action block, or pipe output into a variable" },
      { k: "OFMT",         v: "Format for printing numbers — default %.6g. Set OFMT=\"%.2f\" for currency" },
    ],
    linksLabel: "uses",
    links: ["awk-basics", "awk-fields", "awk-patterns"],
    code: `#!/usr/bin/awk -f
# report.awk — department salary summary

BEGIN {
  FS = ","
  OFS = "\t"
  printf "%-15s %8s %8s %5s\n", "DEPT", "AVG_SAL", "TOTAL", "COUNT"
  print  "----------------------------------------------"
}

NR > 1 {
  dept[$2]   += $3
  count[$2]++
  if ($3+0 > max[$2]+0) max[$2] = $3
}

END {
  for (d in dept) {
    avg = dept[d] / count[d]
    printf "%-15s %8.0f %8d %5d\n", d, avg, dept[d], count[d]
  }
  print  "----------------------------------------------"
  printf "%-15s %8s %8d\n", "TOTAL", "-", total_sal
}`,
    output: [
      "DEPT              AVG_SAL    TOTAL COUNT",
      "----------------------------------------------",
      "engineering         95750   383000     4",
      "product             87000   261000     3",
      "design              65500   131000     2",
    ],
  },
  {
    id: "sed-awk-pipelines",
    label: "sed + awk pipelines",
    color: "#c792ea",
    filename: "terminal",
    role: "In pipelines, use sed to reshape lines (substitute, delete, insert) and awk to compute on columns (sums, filters, reports). Chain them with grep, sort, and cut as needed: sed fixes shape, awk fixes fields and numbers.",
    attrs: [
      { k: "sed | awk",     v: "Transform structure with sed first, then compute or filter with awk" },
      { k: "awk | sort",    v: "Extract a field with awk, then sort the result" },
      { k: "grep | awk",    v: "Filter lines with grep, then reshape columns with awk" },
      { k: "awk | sed",     v: "Extract with awk, then clean up formatting with sed" },
      { k: "when to use sed",v: "Line-oriented text substitution, deletion, insertion. Simple s/// replacements" },
      { k: "when to use awk",v: "Field-level processing, arithmetic, aggregation, multi-column reports" },
    ],
    linksLabel: "combines",
    links: ["sed-substitute", "awk-fields", "awk-programs"],
    code: String.raw`# Strip comments and blanks, then summarize with awk
sed -e '/^#/d' -e '/^$/d' config.ini | awk -F= '{ print $1 }' | sort

# Extract errors from log, count per hour
grep "ERROR" app.log \
  | sed 's/\([0-9]\{2\}\):[0-9]*.*/\1/' \
  | sort | uniq -c | sort -rn

# CSV: clean fields with sed, then report with awk
sed 's/ //g' dirty.csv \
  | awk -F, 'NR>1 { sum[$2]+=$3; n[$2]++ }
             END  { for(d in sum) printf "%s: %.0f\n", d, sum[d]/n[d] }'

# Reformat a date field and compute age
awk -F, 'NR>1 { cmd="date -d "$5" +%s"; cmd | getline ts; close(cmd)
               age = int((systime()-ts)/86400/365)
               print $1, age }' people.csv

# Generate a markdown table from CSV
awk -F, 'BEGIN { OFS=" | " }
  NR==1 { print "| "$0" |"; sep="|-"; for(i=1;i<=NF;i++) sep=sep"---|"; print sep }
  NR>1  { print "| "$0" |" }' employees.csv \
  | sed 's/,/ | /g'`,
    output: [
      "engineering: 95750",
      "product: 87000",
      "design: 65500",
      "",
      "| name | dept | salary | level |",
      "|---|---|---|---|",
      "| alice | engineering | 92000 | senior |",
    ],
  },
];

const FLOW_ORDER = ["sed-basics", "sed-substitute", "sed-advanced", "awk-basics", "awk-fields", "awk-patterns", "awk-programs", "sed-awk-pipelines"];

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default function SedAwkExplorer() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("sed-basics");
  const [page,     setPage]     = useState("explorer");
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

        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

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

            {/* breadcrumb */}
            <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="back-link" onClick={() => navigate("/")}>← home</button>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.border2 }}>/</span>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: "#c792ea" }}>sed & awk</span>
            </div>

            <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "#c792ea", marginBottom: "1rem" }}>
              Bash · Text Processing · sed &amp; awk
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.8rem)", fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "0.8rem" }}>
              <span style={{ color: "#e06c75" }}>sed</span> <span style={{ color: T.dim }}>&</span> <span style={{ color: "#56b6c2" }}>awk</span> explorer
            </h1>
            <p style={{ fontSize: "1rem", color: T.muted, maxWidth: "60ch", fontWeight: 300 }}>
              The two workhorses of Unix text processing. sed for stream editing and substitution; awk for field-level computation and reporting — with a live playground against real CSV data.
            </p>

            {/* tabs */}
            <div style={{ display: "flex", gap: 8, marginTop: "1.5rem" }}>
              <button className="nav-tab" onClick={() => setPage("explorer")}
                style={page === "explorer" ? { background: "rgba(199,146,234,0.12)", borderColor: "#c792ea", color: "#c792ea" } : {}}>
                concepts
              </button>
              <button className="nav-tab" onClick={() => setPage("demo")}
                style={page === "demo" ? { background: "rgba(199,146,234,0.12)", borderColor: "#c792ea", color: "#c792ea" } : {}}>
                live demo
              </button>
            </div>
          </header>

          {/* ══════════════════════ DEMO PAGE ══════════════════════ */}
          {page === "demo" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <div style={{ marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.4rem" }}>Interactive sed &amp; awk sandbox</h2>
                <p style={{ color: T.muted, fontSize: "0.9rem", fontWeight: 300 }}>
                  Select a preset to see the command, what it does, and the live input → output transformation against a sample employees CSV.
                </p>
              </div>
              <LiveDemo />

              {/* quick reference strip */}
              <div style={{ marginTop: 24 }}>
                <div className="prose-eyebrow" style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
                  quick reference
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
                  {[
                    { tool: "sed", color: "#e06c75", label: "In-place replace",      cmd: "sed -i 's/old/new/g' file" },
                    { tool: "sed", color: "#e06c75", label: "Delete matching lines",  cmd: "sed '/pattern/d' file" },
                    { tool: "sed", color: "#e06c75", label: "Print line range",       cmd: "sed -n '5,10p' file" },
                    { tool: "sed", color: "#e06c75", label: "Strip trailing spaces",  cmd: "sed 's/[[:space:]]*$//' file" },
                    { tool: "awk", color: "#56b6c2", label: "Sum a column",           cmd: "awk -F, '{sum+=$3} END{print sum}'" },
                    { tool: "awk", color: "#56b6c2", label: "Print unique values",    cmd: "awk '!seen[$0]++'" },
                    { tool: "awk", color: "#56b6c2", label: "Count field occurrences",cmd: "awk -F, '{count[$2]++} END{for(k in count) print k, count[k]}'" },
                    { tool: "awk", color: "#56b6c2", label: "Format as table",        cmd: "awk '{printf \"%-20s %s\\n\", $1, $2}'" },
                  ].map(item => (
                    <div key={item.label}
                      style={{ background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 8, padding: "10px 14px", transition: "border-color .15s" }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = item.color}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <span style={{ fontFamily: T.mono, fontSize: 9, padding: "1px 5px", borderRadius: 3, border: `0.5px solid ${item.color}`, color: item.color }}>{item.tool}</span>
                        <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>{item.label}</span>
                      </div>
                      <div style={{ fontFamily: T.mono, fontSize: 11, color: T.dim }}>{item.cmd}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════ CONCEPTS PAGE ══════════════════════ */}
          {page === "explorer" && (
            <div style={{ animation: "fadeIn .2s ease" }}>

              {/* ── Widget ── */}
              <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden" }}>

                {/* titlebar */}
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 16px", background: T.surface2, borderBottom: `1px solid ${T.border}` }}>
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
                  <span style={{ fontFamily: T.mono, fontSize: "0.68rem", color: T.muted, marginLeft: 4 }}>
                    sed_awk_explorer — click a concept to explore
                  </span>
                </div>

                <div style={{ padding: 20 }}>

                  {/* selector — split sed / awk visually */}
                  <div style={{ marginBottom: 18 }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                      <span style={{ fontFamily: T.mono, fontSize: 10, color: "#e06c75", alignSelf: "center", minWidth: 28 }}>sed</span>
                      {SECTIONS.filter(s => s.id.startsWith("sed")).map(s => (
                        <button key={s.id} className="blk-btn" onClick={() => setActiveId(s.id)}
                          style={activeId === s.id ? { background: `${s.color}26`, borderColor: s.color, color: s.color } : {}}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <span style={{ fontFamily: T.mono, fontSize: 10, color: "#56b6c2", alignSelf: "center", minWidth: 28 }}>awk</span>
                      {SECTIONS.filter(s => s.id.startsWith("awk") || s.id === "sed-awk-pipelines").map(s => (
                        <button key={s.id} className="blk-btn" onClick={() => setActiveId(s.id)}
                          style={activeId === s.id ? { background: `${s.color}26`, borderColor: s.color, color: s.color } : {}}>
                          {s.label}
                        </button>
                      ))}
                    </div>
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
                              <span style={{ fontFamily: T.mono, color: T.dim, minWidth: 100, flexShrink: 0 }}>{a.k}</span>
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
                            sample output
                          </div>
                          {active.output.map((line, i) => (
                            <div key={i} style={{
                              fontFamily: T.mono, fontSize: 11, lineHeight: 1.8,
                              color: line === "" ? T.dim
                                   : line.startsWith("#") ? SYN.comment
                                   : line.startsWith("[OK]") ? "#28c840"
                                   : line.startsWith("---") ? T.dim
                                   : line.startsWith("|") ? "#56b6c2"
                                   : "#7a9ec2",
                            }}>{line || "\u00a0"}</div>
                          ))}
                        </div>

                        {/* try in demo */}
                        <button
                          onClick={() => setPage("demo")}
                          style={{
                            marginTop: 10, width: "100%", padding: "7px 0",
                            fontFamily: T.mono, fontSize: 11, cursor: "pointer",
                            background: "rgba(199,146,234,0.07)",
                            border: "0.5px solid rgba(199,146,234,0.3)",
                            borderRadius: 6, color: "#c792ea",
                            transition: "all .15s", letterSpacing: "0.04em",
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(199,146,234,0.14)"; e.currentTarget.style.borderColor = "#c792ea"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(199,146,234,0.07)"; e.currentTarget.style.borderColor = "rgba(199,146,234,0.3)"; }}
                        >
                          try it in the live demo →
                        </button>
                      </div>
                    </div>

                    {/* Code panel */}
                    <CodePanel code={active.code} filename={active.filename} tag={active.label} tagColor={active.color} />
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
                  How they fit together
                </div>
                <h2 style={{ fontSize: "1.3rem", fontWeight: 500, marginBottom: "0.75rem", letterSpacing: "-0.01em" }}>
                  sed transforms, awk computes
                </h2>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75 }}>
                  The mental model: reach for <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#e06c75", background: "rgba(224,108,117,0.1)", padding: "1px 5px", borderRadius: 3 }}>sed</code> when you need to transform the structure of text — substitutions, deletions, insertions. Reach for <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#56b6c2", background: "rgba(86,182,194,0.1)", padding: "1px 5px", borderRadius: 3 }}>awk</code> when you need to work with fields, do arithmetic, or produce a report. Use them together in pipelines when a task needs both.
                </p>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75, marginTop: "0.6rem" }}>
                  In CI/CD scripts the most common pattern is using <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#c792ea", background: "rgba(199,146,234,0.1)", padding: "1px 5px", borderRadius: 3 }}>awk</code> to extract a version number or a field from a config file, and <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#c792ea", background: "rgba(199,146,234,0.1)", padding: "1px 5px", borderRadius: 3 }}>sed</code> to do in-place token replacement in YAML or .env files during a deployment pipeline.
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
                      { icon: "#!",  color: "#7896f5", label: "bash concepts →",  sub: "Pipes, loops and variables that wrap sed & awk", to: "/bash" },
                      { icon: "|",   color: "#3ecb8a", label: "grep explorer →",   sub: "Filter lines before passing to sed or awk", to: "/grep" },
                      { icon: "git", color: "#f0ab48", label: "git explorer →",    sub: "sed -i for in-place edits in git hooks", to: "/git" },
                      { icon: "ci",  color: "#e8663d", label: ".gitlab-ci.yml →",  sub: "awk & sed for config patching in CI scripts", to: "/gitlab-ci" },
                      { icon: ".*",  color: "#f0ab48", label: "regex explorer →",  sub: "The pattern syntax inside every sed s/// and awk ~", to: "/regex" },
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
                  <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.08em" }}>bash · text processing · sed &amp; awk</div>
                </div>
              </section>

            </div>
          )}

        </div>
      </div>
    </>
  );
}
