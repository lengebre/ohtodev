import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

/* ─────────────────────────────────────────────────────────────────────────────
   DESIGN TOKENS  (matched exactly to terraform_blocks_explorer.html)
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
   SYNTAX HIGHLIGHTER
   Pure regex approach — returns <span> elements, never undefined.
───────────────────────────────────────────────────────────────────────────── */
const SYN = {
  comment: "#454e62",
  string: "#3ecb8a",
  keyword: "#7baaf7",
  varcolor: "#56b6c2",
  flag: "#e5c07b",
  num: "#d19a66",
  plain: "#c8cfe8",
};

// One master regex — order matters, earlier alternatives win
const MASTER_RE = /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\$\(\([^)]*\)\)|\$\([^)]*\)|\$\{[^}]*\}|\$[\w@#?*!-]+|(-[a-zA-Z]+(?=\s|$|\]))|\b(\d+)\b|\b(if|then|else|elif|fi|for|do|done|while|until|in|case|esac|function|return|exit|local|set|export|readonly|declare|source|shift|break|continue|trap|unset|echo|printf|read|true|false)\b/g;

function tokenizeLine(line) {
  if (line === undefined || line === null) return [];
  const str = String(line);
  if (/^\s*#/.test(str)) {
    return [{ color: SYN.comment, text: str, italic: true }];
  }
  const result = [];
  let last = 0;
  let m;
  MASTER_RE.lastIndex = 0;
  while ((m = MASTER_RE.exec(str)) !== null) {
    if (m.index > last) {
      result.push({ color: SYN.plain, text: str.slice(last, m.index) });
    }
    const tok = m[0];
    let color = SYN.plain;
    let italic = false;
    if (m[1]) { color = SYN.comment; italic = true; }
    else if (m[2]) { color = SYN.string; }
    else if (tok.startsWith("$")) { color = SYN.varcolor; }
    else if (m[3]) { color = SYN.flag; }
    else if (m[4] !== undefined) { color = SYN.num; }
    else if (m[5]) { color = SYN.keyword; }
    result.push({ color, text: tok, italic });
    last = m.index + tok.length;
  }
  if (last < str.length) {
    result.push({ color: SYN.plain, text: str.slice(last) });
  }
  return result;
}

function HighlightedLine({ line }) {
  const tokens = tokenizeLine(line);
  if (tokens.length === 0) return <span>{"\u00a0"}</span>;
  return (
    <>
      {tokens.map((t, i) => (
        <span key={i} style={{ color: t.color, fontStyle: t.italic ? "italic" : "normal" }}>
          {t.text}
        </span>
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
      <pre style={{
        padding: "14px 16px", fontFamily: T.mono, fontSize: 12,
        lineHeight: 1.85, overflowX: "auto", whiteSpace: "pre",
        margin: 0, background: "transparent",
      }}>
        {lines.map((line, i) => (
          <div key={i}><HighlightedLine line={line} /></div>
        ))}
      </pre>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   DATA
───────────────────────────────────────────────────────────────────────────── */
const SECTIONS = [
  {
    id: "shebang",
    label: "shebang",
    color: "#7896f5",
    filename: "script.sh — line 1",
    role: "The very first line of every bash script. Tells the kernel which interpreter to hand the file to. Even a blank line above it breaks execution — it must be byte 0.",
    attrs: [
      { k: "#!", v: "Magic bytes — kernel reads what follows as the interpreter path" },
      { k: "/bin/bash", v: "Absolute path to bash. Breaks if bash lives elsewhere on the system" },
      { k: "/usr/bin/env bash", v: "Searches $PATH for bash — more portable across distros and macOS" },
      { k: "chmod +x", v: "You must mark the file executable before ./script.sh will run" },
    ],
    linksLabel: "required by every section below",
    links: ["variables", "conditionals", "loops", "functions"],
    code: `#!/bin/bash
# The shebang — must be the very first line

# More portable alternative
#!/usr/bin/env bash

# Make executable and run
# chmod +x script.sh
# ./script.sh`,
    output: ["$ bash --version", "GNU bash, version 5.2.15(1)", "$ ./script.sh", "[OK] Interpreter loaded"],
  },
  {
    id: "variables",
    label: "variables",
    color: "#f0ab48",
    filename: "script.sh",
    role: "Bash variables are untyped strings. No spaces around = in assignment — bash treats NAME = x as calling a command named NAME. Always double-quote expansions to prevent word-splitting.",
    attrs: [
      { k: 'NAME="val"', v: "Assignment — no spaces around =. Unquoted RHS is subject to glob expansion" },
      { k: "$VAR / ${VAR}", v: "Expand a variable. Braces required when the name is adjacent to other text" },
      { k: "$(command)", v: "Command substitution — runs in a subshell, captures stdout as a string" },
      { k: '"$VAR"', v: "Always double-quote to prevent word-splitting on spaces and filename globbing" },
    ],
    linksLabel: "feeds into",
    links: ["input-subst", "conditionals", "loops", "functions", "pipes"],
    code: `#!/bin/bash

NAME="Mo"
COUNT=5
TODAY=$(date +%F)
ARCHIVE="backup_\${TODAY}.tar.gz"

echo "Hello, $NAME"
echo "Today is $TODAY"
echo "Count: $COUNT"
echo "Archive: $ARCHIVE"`,
    output: ["Hello, Mo", "Today is 2026-03-15", "Count: 5", "Archive: backup_2026-03-15.tar.gz"],
  },
  {
    id: "input-subst",
    label: "read & substitution",
    color: "#e8663d",
    filename: "script.sh",
    role: "read pulls data from stdin into shell variables. Command substitution $(...) runs a command and captures its stdout as text. Process substitution <(...) or >(...) exposes a command as a temporary file-like stream so other commands can read from it without an intermediate file.",
    attrs: [
      { k: "read -r var", v: "Read one line into var. -r preserves backslashes instead of treating them as escapes" },
      { k: "read -p \"...\"", v: "Prompt inline before reading from the terminal" },
      { k: "$(command)", v: "Command substitution - capture stdout and strip trailing newlines" },
      { k: "<(command)", v: "Process substitution input - pass command output to tools that expect filenames" },
    ],
    linksLabel: "connects",
    links: ["variables", "functions", "pipes", "conditionals"],
    code: `#!/bin/bash

read -r -p "Environment: " env_name
today=$(date +%F)

echo "Deploying $env_name on $today"

# Feed command output to read without a temp file
read -r user shell < <(printf '%s %s\n' "$USER" "$SHELL")
echo "User: $user"
echo "Shell: $shell"

# Compare two command outputs as if they were files
diff <(printf '%s\n' api worker web | sort) <(printf '%s\n' web api worker | sort)
summary=$(wc -l < deploy.log)
echo "deploy.log has $summary lines"`,
    output: ["Environment: production", "Deploying production on 2026-03-15", "User: mo", "Shell: /bin/bash", "deploy.log has 42 lines"],
  },
  {
    id: "conditionals",
    label: "conditionals",
    color: "#e5c07b",
    filename: "script.sh",
    role: "[ ] is POSIX test — works in any shell. [[ ]] is bash-only but safer: no word-splitting on unquoted variables, supports =~ for regex, and handles empty strings without quoting tricks.",
    attrs: [
      { k: "-f / -d / -e", v: "File tests: -f regular file, -d directory, -e exists (either type)" },
      { k: "-z / -n", v: "String tests: -z true if empty, -n true if non-empty" },
      { k: "-eq / -lt / -gt", v: "Integer comparisons. For strings use == and != inside [[ ]]" },
      { k: "&& / ||", v: "Short-circuit: A && B runs B only if A exits 0. A || B only if A fails" },
    ],
    linksLabel: "uses",
    links: ["variables", "exitcodes"],
    code: `#!/bin/bash

FILE="/etc/hosts"

if [ -f "$FILE" ]; then
  echo "File exists"
elif [ -d "$FILE" ]; then
  echo "That is a directory"
else
  echo "Not found"
fi

# Bash-only modern syntax
[[ "$USER" == "root" ]] && echo "Running as root"
[[ -z "$1" ]] || echo "Got arg: $1"`,
    output: ["File exists", "Running as root"],
  },
  {
    id: "loops",
    label: "loops",
    color: "#98c379",
    filename: "script.sh",
    role: "bash has for, while, and until loops. for...in iterates a whitespace-separated list or glob. while runs while the condition exits 0. until is the logical inverse of while.",
    attrs: [
      { k: "for f in *.log", v: "Glob expands at runtime to all matching filenames in the current directory" },
      { k: "while [ cond ]", v: "Runs while the test exits 0. Use until for the inverse condition" },
      { k: '"$@"', v: "All positional arguments passed to the script, with boundaries preserved" },
      { k: "$(( expr ))", v: "Integer arithmetic — no subshell spawned, faster than calling expr or bc" },
    ],
    linksLabel: "uses",
    links: ["variables", "functions", "exitcodes"],
    code: `#!/bin/bash

# Iterate over files with glob expansion
for f in /var/log/*.log; do
  echo "Processing: $f"
done

# While loop with arithmetic counter
COUNT=0
while [ $COUNT -lt 3 ]; do
  echo "Iteration $COUNT"
  COUNT=$((COUNT + 1))
done

# Loop over script arguments
for arg in "$@"; do
  echo "Arg: $arg"
done`,
    output: ["Processing: /var/log/auth.log", "Processing: /var/log/syslog.log", "Iteration 0", "Iteration 1", "Iteration 2"],
  },
  {
    id: "functions",
    label: "functions",
    color: "#c792ea",
    filename: "script.sh",
    role: "Functions group reusable commands. They have their own positional parameters ($1, $2) independent of the script's own args. Use local to scope variables and avoid polluting globals.",
    attrs: [
      { k: "$1, $2 ...", v: "Function's own positional params — separate from the script-level $1, $2" },
      { k: "local", v: "Scopes a variable to the function. Without local the assignment is global" },
      { k: "return N", v: "Exits the function with code N (0-255). Inspect with $? immediately after" },
      { k: "$(func)", v: "Capture a function's stdout — the idiomatic string return pattern in bash" },
    ],
    linksLabel: "uses / called by",
    links: ["variables", "exitcodes", "pipes"],
    code: `#!/bin/bash

log_info() {
  local msg="$1"
  echo "[INFO] $(date +%T) - $msg"
}

add() {
  local a=$1 b=$2
  echo $(( a + b ))
}

log_info "Script started"

result=$(add 3 7)
echo "3 + 7 = $result"

log_info "Done"`,
    output: ["[INFO] 10:42:31 - Script started", "3 + 7 = 10", "[INFO] 10:42:31 - Done"],
  },
  {
    id: "pipes",
    label: "pipes & I/O",
    color: "#56b6c2",
    filename: "script.sh",
    role: "The pipe | connects stdout of one command to stdin of the next, building processing pipelines. Redirects control where output flows — to files, other streams, or /dev/null.",
    attrs: [
      { k: "|", v: "Pipe — connects stdout to stdin. Each stage runs in a subshell" },
      { k: "> / >>", v: "> truncates and writes; >> appends. Both redirect stdout (fd 1)" },
      { k: "2>&1", v: "Redirects fd 2 (stderr) to wherever fd 1 (stdout) currently points" },
      { k: "/dev/null", v: "Bit bucket — silently discards everything written to it" },
    ],
    linksLabel: "used with",
    links: ["functions", "exitcodes", "variables"],
    code: `#!/bin/bash

# Pipe: stdout of one command into stdin of next
cat server.log | grep "ERROR" | wc -l

# Redirect stdout to a file (overwrites)
echo "Starting..." > run.log

# Append to file
echo "Done" >> run.log

# Merge stderr into stdout
./deploy.sh 2>&1 | tee deploy.log

# Discard all output
noisy_command > /dev/null 2>&1`,
    output: ["42", "Starting...", "[deploy] Rollout complete"],
  },
  {
    id: "exitcodes",
    label: "exit codes",
    color: "#e06c75",
    filename: "script.sh",
    role: "Every command returns an exit code — 0 means success, anything else means failure. set -euo pipefail is the standard safety header for production scripts running in CI/CD.",
    attrs: [
      { k: "$?", v: "Exit code of the last command or function. 0 = success, 1+ = failure" },
      { k: "set -e", v: "Exit immediately when any command returns non-zero" },
      { k: "set -u", v: "Treat unset variables as errors — catches typos before they cause damage" },
      { k: "set -o pipefail", v: "Pipe exit code is the rightmost non-zero status — catches mid-pipe failures" },
    ],
    linksLabel: "used by",
    links: ["conditionals", "functions", "pipes"],
    code: `#!/bin/bash
set -euo pipefail

backup() {
  local src="$1"
  tar -czf "$src.tar.gz" "$src" || return 1
  echo "Backed up: $src"
}

if backup "/var/log/app"; then
  echo "Success"
else
  echo "Backup failed"
  exit 1
fi

echo "Last exit code: $?"`,
    output: ["Backed up: /var/log/app", "Success", "Last exit code: 0"],
  },
];

const FLOW_ORDER = ["shebang", "variables", "input-subst", "conditionals", "loops", "functions", "pipes", "exitcodes"];

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default function BashExplorer() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("shebang");
  const active = SECTIONS.find(s => s.id === activeId) || SECTIONS[0];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=DM+Sans:wght@300;400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .blk-btn {
          padding: 6px 14px;
          border-radius: 6px;
          border: 1.5px solid ${T.border2};
          background: transparent;
          cursor: pointer;
          font-family: ${T.mono};
          font-size: 12px;
          color: ${T.muted};
          transition: all .15s;
          line-height: 1;
        }
        .blk-btn:hover { color: ${T.text}; border-color: #555e72; }

        .chip {
          font-family: ${T.mono};
          font-size: 11px;
          padding: 2px 9px;
          border-radius: 10px;
          cursor: pointer;
          border: 0.5px solid;
          background: transparent;
          transition: opacity .15s;
          display: inline-block;
          line-height: 1.6;
        }
        .chip:hover { opacity: .7; }

        .flow-node {
          font-family: ${T.mono};
          font-size: 11px;
          font-weight: 500;
          padding: 5px 10px;
          border-radius: 5px;
          border: 0.5px solid;
          cursor: pointer;
          white-space: nowrap;
          transition: opacity .15s;
          background: transparent;
          line-height: 1;
        }
        .flow-node:hover { opacity: .75; }
        .flow-node.fn-dim { opacity: 0.18; }

        .mini-card {
          background: ${T.surface};
          border: 0.5px solid ${T.border};
          border-radius: 10px;
          padding: 12px 14px;
          cursor: pointer;
          transition: border-color .15s;
        }

        .prose-eyebrow::after {
          content: '';
          flex: 1;
          height: 1px;
          background: ${T.border};
        }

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
            <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "#7896f5", marginBottom: "1rem" }}>
              Bash · Shell Scripting · Reference
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.8rem)", fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "0.8rem" }}>
              Bash scripting <span style={{ color: "#7896f5" }}>concepts</span> explorer
            </h1>
            <p style={{ fontSize: "1rem", color: T.muted, maxWidth: "60ch", fontWeight: 300 }}>
              Click any concept to see what it does, how it's written, and how it connects to the rest of the script — using real working examples throughout.
            </p>
          </header>

          {/* ── Widget ── */}
          <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 14, overflow: "hidden" }}>

            {/* macOS titlebar */}
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 16px", background: T.surface2, borderBottom: `1px solid ${T.border}` }}>
              <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
              <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
              <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
              <span style={{ fontFamily: T.mono, fontSize: "0.68rem", color: T.muted, marginLeft: 4 }}>
                bash_concepts_explorer — click a concept to explore
              </span>
            </div>

            <div style={{ padding: 20 }}>

              {/* concept selector */}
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
                          <span style={{ fontFamily: T.mono, color: T.dim, minWidth: 80, flexShrink: 0 }}>{a.k}</span>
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

                    {/* Terminal output */}
                    <div style={{ padding: "10px 12px", background: "#080a10", borderRadius: 6, border: `0.5px solid ${T.border}` }}>
                      <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
                        terminal output
                      </div>
                      {active.output.map((line, i) => (
                        <div key={i} style={{
                          fontFamily: T.mono, fontSize: 11, lineHeight: 1.8,
                          color: (line.startsWith("[INFO]") || line.startsWith("[OK]")) ? "#28c840"
                            : (line.startsWith("[ERR]") || line.startsWith("[WARN]")) ? "#e06c75"
                              : line.startsWith("$") ? T.dim
                                : "#7a9ec2",
                        }}>{line}</div>
                      ))}
                    </div>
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
                  execution order — click to jump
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
            <div className="prose-eyebrow" style={{
              fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em",
              textTransform: "uppercase", color: T.dim,
              display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.2rem",
            }}>
              How they fit together
            </div>
            <h2 style={{ fontSize: "1.3rem", fontWeight: 500, marginBottom: "0.75rem", letterSpacing: "-0.01em" }}>
              Eight building blocks, one script
            </h2>
            <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75 }}>
              Every bash script is just these eight concepts wired together. The shebang loads the interpreter, variables and input are captured, substitutions pull command output into the script, functions are defined, then the main logic runs using conditionals, loops, pipes, and exit codes.
            </p>
            <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75, marginTop: "0.6rem" }}>
              In CI/CD pipelines the most important line is{" "}
              <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#7896f5", background: "rgba(120,150,245,0.1)", padding: "1px 5px", borderRadius: 3 }}>
                set -euo pipefail
              </code>{" "}
              — it makes every unhandled error, undefined variable, and silent pipe failure terminate the job immediately rather than drifting into a bad state.
            </p>

            {/* Related guides strip */}
            <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: `1px solid ${T.border}` }}>
              <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, marginBottom: "0.9rem" }}>
                Related guides
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {[
                  { icon: "|", color: "#3ecb8a", label: "grep explorer →", sub: "Flags, regex, pipes & a live interactive sandbox", to: "/grep" },
                  { icon: "git", color: "#f0ab48", label: "git explorer →", sub: "Stage, branch, rebase & a live commit graph", to: "/git" },
                  { icon: "ci", color: "#e8663d", label: ".gitlab-ci.yml →", sub: "Workflow rules, job rules, templates & components", to: "/gitlab-ci" },
                  { icon: "sa", color: "#c792ea", label: "sed & awk →", sub: "Stream editing, field processing & text reports", to: "/sed-awk" },
                  { icon: ".*", color: "#f0ab48", label: "regex explorer →", sub: "Literals, classes, quantifiers, groups & flavors", to: "/regex" },
                ].map(item => (
                  <Link key={item.label} to={item.to}
                    style={{ display: "inline-flex", alignItems: "center", gap: 12, background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 10, padding: "12px 16px", cursor: "pointer", transition: "border-color .15s", textDecoration: "none", color: "inherit" }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = item.color; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = T.border; }}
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
          </section>

        </div>
      </div>
    </>
  );
}
