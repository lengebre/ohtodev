import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

/* ─────────────────────────────────────────────────────────────────────────────
   DESIGN TOKENS  (identical to bash_explainer and grep_explorer)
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
   SYNTAX HIGHLIGHTER  (same engine, git-aware keywords)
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

const MASTER_RE = /(#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\$\(\([^)]*\)\)|\$\([^)]*\)|\$\{[^}]*\}|\$[\w@#?*!-]+|(-[a-zA-Z0-9-]+(?=\s|$|\|))|\b(\d+)\b|\b(git|echo|cat|ls|cd|mkdir|touch|rm|if|then|else|fi|for|do|done|while|in|exit|local|set|export|true|false)\b/g;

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
   LIVE GIT DEMO  — visual branch/commit graph + command builder
───────────────────────────────────────────────────────────────────────────── */

// Commit graph data
const INITIAL_COMMITS = [
  { id: "a1b2c3d", short: "a1b2c3d", msg: "Initial commit", author: "Mo", date: "2026-03-10", branch: "main", x: 0 },
  { id: "e4f5g6h", short: "e4f5g6h", msg: "Add CI pipeline", author: "Mo", date: "2026-03-11", branch: "main", x: 0 },
  { id: "i7j8k9l", short: "i7j8k9l", msg: "Fix lint errors", author: "Mo", date: "2026-03-12", branch: "main", x: 0 },
  { id: "m1n2o3p", short: "m1n2o3p", msg: "Add feature flag", author: "Alice", date: "2026-03-12", branch: "feature", x: 1 },
  { id: "q4r5s6t", short: "q4r5s6t", msg: "Update README", author: "Mo", date: "2026-03-13", branch: "main", x: 0 },
  { id: "u7v8w9x", short: "u7v8w9x", msg: "Add unit tests", author: "Alice", date: "2026-03-13", branch: "feature", x: 1 },
  { id: "y1z2a3b", short: "y1z2a3b", msg: "Merge feature", author: "Mo", date: "2026-03-14", branch: "main", x: 0 },
  { id: "c4d5e6f", short: "c4d5e6f", msg: "Hotfix typo", author: "Mo", date: "2026-03-15", branch: "main", x: 0 },
];

const BRANCH_COLORS = { main: "#7896f5", feature: "#c792ea", hotfix: "#e06c75" };

function CommitNode({ commit, isHead, isSelected, onClick }) {
  const color = BRANCH_COLORS[commit.branch] || "#7a8499";
  return (
    <div
      onClick={() => onClick(commit)}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "8px 12px", cursor: "pointer", borderRadius: 6,
        background: isSelected ? `${color}18` : "transparent",
        border: `0.5px solid ${isSelected ? color : "transparent"}`,
        transition: "all .15s",
      }}
      onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = `${T.surface2}`; }}
      onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = "transparent"; }}
    >
      {/* branch lane indicators */}
      <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 48, flexShrink: 0 }}>
        {commit.x === 1 && <div style={{ width: 20, flexShrink: 0 }} />}
        <div style={{ position: "relative", width: 12, height: 12, flexShrink: 0 }}>
          <div style={{
            width: 12, height: 12, borderRadius: "50%",
            border: `2px solid ${color}`,
            background: isHead ? color : "#0a0c10",
            boxShadow: isHead ? `0 0 0 3px ${color}30` : "none",
          }} />
        </div>
        {commit.x === 0 && <div style={{ width: 20, flexShrink: 0 }} />}
      </div>

      {/* hash */}
      <span style={{ fontFamily: T.mono, fontSize: 11, color: color, minWidth: 62, flexShrink: 0 }}>{commit.short}</span>

      {/* message */}
      <span style={{ fontFamily: T.sans, fontSize: 12, color: isSelected ? T.text : T.muted, flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {commit.msg}
      </span>

      {/* meta */}
      <span style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, flexShrink: 0 }}>{commit.date}</span>

      {/* badges */}
      <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
        {isHead && (
          <span style={{ fontFamily: T.mono, fontSize: 9, padding: "1px 6px", borderRadius: 4, border: `0.5px solid ${BRANCH_COLORS.main}`, color: BRANCH_COLORS.main, background: `${BRANCH_COLORS.main}1a` }}>HEAD</span>
        )}
        <span style={{ fontFamily: T.mono, fontSize: 9, padding: "1px 6px", borderRadius: 4, border: `0.5px solid ${color}`, color: color, background: `${color}1a` }}>{commit.branch}</span>
      </div>
    </div>
  );
}

function LiveDemo() {
  const [selected, setSelected] = useState(null);
  const [activeCmd, setActiveCmd] = useState("log");

  const headCommit = INITIAL_COMMITS[INITIAL_COMMITS.length - 1];

  const COMMANDS = [
    {
      id: "log",
      label: "git log",
      color: "#7896f5",
      desc: "Browse the commit history. The graph above shows what --oneline --graph would produce.",
      cmd: selected
        ? `git show ${selected.short}`
        : `git log --oneline --graph --all`,
      output: selected
        ? [
          `commit ${selected.id}`,
          `Author: ${selected.author} <${selected.author.toLowerCase()}@team.dev>`,
          `Date:   ${selected.date}`,
          ``,
          `    ${selected.msg}`,
        ]
        : INITIAL_COMMITS.slice().reverse().map(c =>
          `${c.branch === "main" ? "*" : "|"} ${c.short} ${c.msg}`
        ),
    },
    {
      id: "diff",
      label: "git diff",
      color: "#3ecb8a",
      desc: "Show what changed. Without arguments shows unstaged changes. Specify commits or branches to compare.",
      cmd: selected
        ? `git diff ${selected.short}^ ${selected.short}`
        : `git diff HEAD~1 HEAD`,
      output: selected
        ? [
          `diff --git a/src/main.sh b/src/main.sh`,
          `index e69de29..b6fc4c6 100644`,
          `--- a/src/main.sh`,
          `+++ b/src/main.sh`,
          `@@ -0,0 +1,3 @@`,
          `+# ${selected.msg}`,
          `+set -euo pipefail`,
          `+echo "done"`,
        ]
        : [
          `diff --git a/README.md b/README.md`,
          `--- a/README.md`,
          `+++ b/README.md`,
          `@@ -1 +1,2 @@`,
          `-# Project`,
          `+# Project`,
          `+Updated docs`,
        ],
    },
    {
      id: "reset",
      label: "git reset",
      color: "#e06c75",
      desc: "Move HEAD and optionally the index and working tree. --soft keeps staged changes, --mixed unstages them, --hard discards everything.",
      cmd: selected
        ? `git reset --soft ${selected.short}`
        : `git reset --soft HEAD~1`,
      output: selected
        ? [`Unstaged changes after reset:`, `M\tsrc/main.sh`]
        : [`Unstaged changes after reset:`, `M\tREADME.md`, `M\tCHANGELOG.md`],
    },
    {
      id: "stash",
      label: "git stash",
      color: "#f0ab48",
      desc: "Temporarily shelve uncommitted changes so you can switch context. stash pop brings them back; stash list shows all stashes.",
      cmd: `git stash push -m "WIP: ${selected ? selected.msg : "work in progress"}"`,
      output: [
        `Saved working directory and index state`,
        `On ${selected ? selected.branch : "main"}: WIP: ${selected ? selected.msg : "work in progress"}`,
      ],
    },
  ];

  const cmd = COMMANDS.find(c => c.id === activeCmd) || COMMANDS[0];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>

      {/* Left: commit graph */}
      <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>git log --oneline --graph --all</span>
          <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: `0.5px solid #c792ea`, color: "#c792ea", background: "#c792ea1e" }}>interactive</span>
        </div>

        {/* branch label strip */}
        <div style={{ display: "flex", gap: 8, padding: "8px 12px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          {Object.entries(BRANCH_COLORS).map(([branch, color]) => (
            INITIAL_COMMITS.some(c => c.branch === branch) && (
              <span key={branch} style={{ display: "flex", alignItems: "center", gap: 5, fontFamily: T.mono, fontSize: 10, color }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" }} />
                {branch}
              </span>
            )
          ))}
          <span style={{ marginLeft: "auto", fontFamily: T.mono, fontSize: 10, color: T.dim }}>click a commit</span>
        </div>

        {/* commits */}
        <div style={{ padding: "6px 4px" }}>
          {INITIAL_COMMITS.slice().reverse().map(c => (
            <CommitNode
              key={c.id}
              commit={c}
              isHead={c.id === headCommit.id}
              isSelected={selected && selected.id === c.id}
              onClick={setSelected}
            />
          ))}
        </div>

        {/* selected detail */}
        {selected && (
          <div style={{ padding: "10px 14px", borderTop: `0.5px solid ${T.border}`, background: T.surface2 }}>
            <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>selected commit</div>
            <div style={{ display: "grid", gridTemplateColumns: "60px 1fr", gap: "4px 10px", fontFamily: T.mono, fontSize: 11 }}>
              <span style={{ color: T.dim }}>hash</span>   <span style={{ color: BRANCH_COLORS[selected.branch] || T.muted }}>{selected.id}</span>
              <span style={{ color: T.dim }}>msg</span>    <span style={{ color: T.text }}>{selected.msg}</span>
              <span style={{ color: T.dim }}>author</span> <span style={{ color: T.muted }}>{selected.author}</span>
              <span style={{ color: T.dim }}>branch</span> <span style={{ color: BRANCH_COLORS[selected.branch] || T.muted }}>{selected.branch}</span>
            </div>
          </div>
        )}
      </div>

      {/* Right: command panel */}
      <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>command builder</span>
          <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: `0.5px solid ${cmd.color}`, color: cmd.color, background: `${cmd.color}1e` }}>{cmd.label}</span>
        </div>

        {/* command tabs */}
        <div style={{ display: "flex", gap: 0, borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          {COMMANDS.map(c => (
            <button
              key={c.id}
              onClick={() => setActiveCmd(c.id)}
              style={{
                fontFamily: T.mono, fontSize: 11, padding: "7px 12px",
                background: "transparent", border: "none", cursor: "pointer",
                borderBottom: activeCmd === c.id ? `2px solid ${c.color}` : "2px solid transparent",
                color: activeCmd === c.id ? c.color : T.dim,
                transition: "all .15s",
              }}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* description */}
        <div style={{ padding: "10px 14px", borderBottom: `0.5px solid ${T.border}`, fontSize: 12, color: T.muted, lineHeight: 1.6 }}>
          {cmd.desc}
          {selected && <span style={{ color: T.dim }}> Showing context for <span style={{ color: BRANCH_COLORS[selected.branch] || T.muted, fontFamily: T.mono, fontSize: 11 }}>{selected.short}</span>.</span>}
        </div>

        {/* command */}
        <div style={{ padding: "8px 14px", borderBottom: `0.5px solid ${T.border}`, background: "#07090d", fontFamily: T.mono, fontSize: 12 }}>
          <span style={{ color: T.dim }}>$ </span>
          <span style={{ color: SYN.keyword }}>git </span>
          <span style={{ color: T.text }}>{cmd.cmd.replace(/^git /, "")}</span>
        </div>

        {/* output */}
        <div style={{ padding: "10px 14px", flex: 1, overflowY: "auto", minHeight: 120 }}>
          {cmd.output.map((line, i) => (
            <div key={i} style={{
              fontFamily: T.mono, fontSize: 11, lineHeight: 1.85,
              color: line.startsWith("+") ? "#3ecb8a"
                : line.startsWith("-") ? "#e06c75"
                  : line.startsWith("@@") ? "#c792ea"
                    : line.startsWith("commit") ? "#7896f5"
                      : line.startsWith("Author") || line.startsWith("Date") ? T.muted
                        : line.startsWith("*") || line.startsWith("|") ? "#7896f5"
                          : line === "" ? T.dim
                            : "#7a9ec2",
            }}>{line || "\u00a0"}</div>
          ))}
        </div>

        {!selected && (
          <div style={{ padding: "6px 14px", borderTop: `0.5px solid ${T.border}`, fontFamily: T.mono, fontSize: 10, color: T.dim, background: T.surface2 }}>
            click a commit in the graph to see context-aware commands
          </div>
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
    id: "basics",
    label: "init & clone",
    color: "#7896f5",
    filename: "terminal",
    role: "Start with git init to create a new repo (adds a .git folder) or git clone to copy a remote repo and set origin for you. git status shows what Git sees in your working tree.",
    attrs: [
      { k: "git init", v: "Create a new repo in the current directory — adds a .git folder" },
      { k: "git clone <url>", v: "Clone a remote repo locally; sets up 'origin' remote automatically" },
      { k: ".git/", v: "The hidden directory where all commits, refs, and config are stored" },
      { k: "git status", v: "The most useful daily command — shows staged, unstaged, and untracked files" },
    ],
    linksLabel: "leads to",
    links: ["staging", "branching", "remotes", "tags-config"],
    code: `# Start a new repo
git init my-project
cd my-project

# Clone an existing repo
git clone git@github.com:org/repo.git
git clone https://github.com/org/repo.git

# Check what git sees
git status

# See the full config
cat .git/config

# Set identity (required for commits)
git config --global user.name "Mo"
git config --global user.email "mo@team.dev"`,
    output: ["Initialized empty Git repository in /my-project/.git/", "On branch main", "nothing to commit, working tree clean"],
  },
  {
    id: "staging",
    label: "stage & commit",
    color: "#3ecb8a",
    filename: "terminal",
    role: "Three places for changes: your working files, the index (staging) for the next commit, and the repo’s saved commits. git add stages edits; git commit records whatever is staged.",
    attrs: [
      { k: "git add <file>", v: "Stage a specific file. git add . stages all changes in the current directory" },
      { k: "git add -p", v: "Interactive patch mode — stage individual hunks, not whole files" },
      { k: "git commit -m", v: "Commit with an inline message. Without -m, opens $EDITOR" },
      { k: "git commit --amend", v: "Rewrite the last commit — message, author, or staged content" },
      { k: "git restore", v: "git restore <file> discards working tree changes; --staged unstages" },
    ],
    linksLabel: "feeds into",
    links: ["branching", "history", "remotes"],
    code: `# Stage specific files
git add src/main.sh
git add -p              # interactive hunk selection

# Stage everything
git add .

# See what's staged vs unstaged
git diff --staged       # staged vs last commit
git diff                # unstaged changes

# Commit staged changes
git commit -m "feat: add log rotation"

# Amend the last commit (before pushing)
git commit --amend --no-edit

# Unstage a file (keep working tree change)
git restore --staged src/main.sh

# Discard working tree change entirely
git restore src/main.sh`,
    output: ["[main a1b2c3d] feat: add log rotation", " 1 file changed, 14 insertions(+)", " src/main.sh | 14 +++++++++++++"],
  },
  {
    id: "branching",
    label: "branches",
    color: "#c792ea",
    filename: "terminal",
    role: "A branch is a movable pointer to a commit—cheap to create. Typical flow: branch from main, commit, open a PR, merge. Use git switch (or checkout) to change which branch you are on.",
    attrs: [
      { k: "git branch <name>", v: "Create a branch at the current commit without switching to it" },
      { k: "git switch -c <name>", v: "Create and switch to a new branch in one step (modern syntax)" },
      { k: "git merge <branch>", v: "Merge named branch into the current branch — creates a merge commit" },
      { k: "git rebase <branch>", v: "Replay your commits on top of another branch — linear history, no merge commits" },
      { k: "git branch -d", v: "Delete a branch that has been merged. -D forces deletion even if unmerged" },
    ],
    linksLabel: "leads to",
    links: ["merge", "rebase", "remotes"],
    code: `# Create and switch to a new branch
git switch -c feature/log-rotation

# List all branches (local + remote)
git branch -a

# Switch between branches
git switch main
git switch feature/log-rotation

# Merge feature branch into main
git switch main
git merge feature/log-rotation

# Rebase instead of merge (linear history)
git switch feature/log-rotation
git rebase main

# Delete merged branch
git branch -d feature/log-rotation

# Rename current branch
git branch -m new-name`,
    output: ["Switched to a new branch 'feature/log-rotation'", "Updating a1b2c3d..e4f5g6h", "Fast-forward", " src/main.sh | 14 ++++++++++++++"],
  },
  {
    id: "merge",
    label: "git merge",
    color: "#3ecb8a",
    filename: "terminal",
    role: "merge combines another branch into your current branch. When Git cannot fast-forward, it adds a merge commit with two parents so git log --graph still shows how branches joined. Use merge when you want that full branch story preserved.",
    attrs: [
      { k: "fast-forward", v: "If the target has no new commits, git just moves the pointer forward — no merge commit" },
      { k: "--no-ff", v: "Force a merge commit even on fast-forward — preserves branch in the graph" },
      { k: "--squash", v: "Collapse all branch commits into one staged change; you write the final commit message" },
      { k: "merge conflict", v: "When both branches touched the same lines, git marks them with <<<< ==== >>>> markers" },
      { k: "git mergetool", v: "Launch a visual diff tool to resolve conflicts file by file" },
      { k: "MERGE_HEAD", v: "File in .git/ that exists during an in-progress merge — used by git status" },
    ],
    linksLabel: "works with",
    links: ["branching", "rebase", "history"],
    code: `# Standard merge (creates merge commit)
git switch main
git merge feature/log-rotation

# Force a merge commit even if fast-forward possible
git merge --no-ff feature/log-rotation

# Squash all feature commits into one staged change
git merge --squash feature/log-rotation
git commit -m "feat: log rotation (#42)"

# Abort a merge mid-conflict
git merge --abort

# After resolving conflicts manually
git add src/main.sh
git commit                  # completes the merge

# Merge with a custom commit message
git merge feature/log-rotation -m "Merge: add log rotation"`,
    output: ["Merge made by the 'ort' strategy.", " src/main.sh | 14 ++++++++++++", " 1 file changed, 14 insertions(+)", "", "# on conflict:", "CONFLICT (content): Merge conflict in src/main.sh", "Automatic merge failed; fix conflicts and then commit"],
  },
  {
    id: "rebase",
    label: "git rebase",
    color: "#c792ea",
    filename: "terminal",
    role: "rebase reapplies your commits on top of another branch, giving new commit hashes and a straight line—no merge commit. Use it to update a feature branch from main or to tidy local commits before a PR. Do not rebase commits others have already based work on.",
    attrs: [
      { k: "git rebase main", v: "Replay current branch's commits on top of main's latest commit" },
      { k: "git rebase -i HEAD~N", v: "Interactive rebase — reorder, squash, edit, or drop the last N commits" },
      { k: "pick / squash / fixup", v: "Interactive actions: pick keeps, squash merges + edits message, fixup merges silently" },
      { k: "reword", v: "Keep the commit but stop to edit its message" },
      { k: "git rebase --abort", v: "Cancel an in-progress rebase and return to the original state" },
      { k: "git push --force-with-lease", v: "Required after rebase on a pushed branch — safer than --force, checks for remote changes" },
    ],
    linksLabel: "works with",
    links: ["branching", "merge", "history"],
    code: `# Update feature branch with latest main (linear)
git switch feature/log-rotation
git rebase main

# Resolve conflict during rebase, then continue
git add src/main.sh
git rebase --continue

# Abort if things go wrong
git rebase --abort

# Interactive: clean up last 3 commits before PR
git rebase -i HEAD~3
# In the editor:
#   pick  a1b2c3d Add skeleton
#   squash e4f5g6h Fix typo
#   fixup  i7j8k9l WIP debug logs

# After rebase, force-push safely
git push --force-with-lease origin feature/log-rotation

# Rebase onto a specific commit (not a branch tip)
git rebase --onto main feature/old feature/new`,
    output: ["Successfully rebased and updated refs/heads/feature/log-rotation.", "", "# interactive rebase opens EDITOR:", "pick  a1b2c3d Add skeleton", "squash e4f5g6h Fix typo", "fixup  i7j8k9l WIP debug logs", "", "# result: one clean commit on top of main"],
  },
  {
    id: "remotes",
    label: "remotes",
    color: "#f0ab48",
    filename: "terminal",
    role: "A remote is a nickname (usually origin) for the server copy of the repo. git fetch downloads new commits without changing your files; git pull fetches and then merges (or rebases with --rebase) into your branch.",
    attrs: [
      { k: "git remote -v", v: "List all remotes and their fetch/push URLs" },
      { k: "git fetch", v: "Download remote commits and refs. Does not touch your working tree" },
      { k: "git pull", v: "Fetch from remote and merge (or rebase with --rebase) into current branch" },
      { k: "git push", v: "Upload local commits to the remote branch" },
      { k: "git push -u origin", v: "Push and set the upstream tracking branch — needed on first push" },
    ],
    linksLabel: "works with",
    links: ["branching", "staging", "history", "tags-config"],
    code: `# See configured remotes
git remote -v

# Add a remote
git remote add origin git@github.com:org/repo.git

# Download remote changes (safe, no merge)
git fetch origin

# Pull and rebase instead of merge
git pull --rebase origin main

# Push current branch, set upstream
git push -u origin feature/log-rotation

# Push to a different remote branch name
git push origin local-branch:remote-branch

# Delete a remote branch
git push origin --delete feature/old-branch

# Prune stale remote tracking refs
git fetch --prune`,
    output: ["origin  git@github.com:org/repo.git (fetch)", "origin  git@github.com:org/repo.git (push)", "Branch 'feature/log-rotation' set up to track 'origin/feature/log-rotation'"],
  },
  {
    id: "tags-config",
    label: "tags & config",
    color: "#ff9e64",
    filename: "terminal",
    role: "Tags mark important commits like releases. Git config stores identity, aliases, and defaults at global or repo scope. Use annotated tags for releases and set user.name/user.email before making commits.",
    attrs: [
      { k: "git tag <name>", v: "Create a lightweight tag at the current commit" },
      { k: "git tag -a <name> -m", v: "Create an annotated tag with a message - preferred for releases" },
      { k: "git push origin <tag>", v: "Push a single tag to the remote" },
      { k: "git push origin --tags", v: "Push all local tags" },
      { k: "git config --global user.name", v: "Set your global commit author name" },
      { k: "git config --global user.email", v: "Set your global commit author email" },
      { k: "git config --global alias.*", v: "Create shortcuts like st=status or lg=log --oneline --graph --all" },
    ],
    linksLabel: "works with",
    links: ["history", "remotes", "scripting"],
    code: `# Create tags
git tag v1.4.2
git tag -a v1.4.2 -m "Release v1.4.2"

# List and inspect tags
git tag
git show v1.4.2

# Push tags
git push origin v1.4.2
git push origin --tags

# Delete a tag locally and remotely
git tag -d v1.4.2
git push origin :refs/tags/v1.4.2

# Set global identity
git config --global user.name "Mo"
git config --global user.email "mo@team.dev"

# Set useful aliases
git config --global alias.st status
git config --global alias.co checkout
git config --global alias.br branch
git config --global alias.lg "log --oneline --graph --all"

# Verify config
git config --global --get-regexp '^(user|alias)\\.'`,
    output: [
      "v1.4.2",
      "tag v1.4.2",
      "Release v1.4.2",
      "user.name Mo",
      "user.email mo@team.dev",
      "alias.st status",
      "alias.lg log --oneline --graph --all",
    ],
  },
  {
    id: "history",
    label: "history & diff",
    color: "#56b6c2",
    filename: "terminal",
    role: "git log shows history; git diff shows line-level changes. Combine flags: --oneline --graph for a compact graph, -S to find commits that touched a string, --follow for a file’s history across renames.",
    attrs: [
      { k: "git log --oneline", v: "Compact one-line-per-commit view — essential for daily navigation" },
      { k: "git log --graph", v: "ASCII branch graph — combine with --all to see all branches" },
      { k: "git diff HEAD~N", v: "Diff working tree against N commits ago" },
      { k: "git log -S <str>", v: "Pickaxe — find commits that added or removed a specific string" },
      { k: "git blame <file>", v: "Annotate every line with the commit and author that last changed it" },
    ],
    linksLabel: "uses",
    links: ["staging", "branching", "undoing"],
    code: `# Pretty one-line history
git log --oneline --graph --all

# Full detail on a specific commit
git show a1b2c3d

# What changed in the last commit
git diff HEAD~1 HEAD

# Search for when a string was introduced
git log -S "set -euo pipefail" --oneline

# Who last changed each line
git blame src/main.sh

# Find commits by message
git log --grep="fix" --oneline

# History of a single file
git log --follow -p src/main.sh

# Compare two branches
git diff main..feature/log-rotation`,
    output: ["* c4d5e6f (HEAD -> main) Hotfix typo", "* y1z2a3b Merge feature", "|\\", "| * u7v8w9x (feature) Add unit tests", "| * m1n2o3p Add feature flag", "|/", "* q4r5s6t Update README"],
  },
  {
    id: "undoing",
    label: "undoing changes",
    color: "#e06c75",
    filename: "terminal",
    role: "Undo depends on state: uncommitted edits (restore), local commits (reset), or shared history (revert adds a new commit that undoes an old one). Avoid rewriting commits that teammates have already pulled.",
    attrs: [
      { k: "git restore", v: "Discard working tree changes (safe). --staged to unstage" },
      { k: "git reset --soft", v: "Move HEAD back, keep changes staged. Safe for local-only commits" },
      { k: "git reset --hard", v: "Move HEAD back, discard all changes. Destructive — data is gone" },
      { k: "git revert <hash>", v: "Create a new commit that undoes a previous one. Safe for shared history" },
      { k: "git reflog", v: "Your safety net — every HEAD movement is logged. Recovery tool of last resort" },
    ],
    linksLabel: "uses",
    links: ["staging", "history", "branching"],
    code: `# Discard unstaged changes in a file
git restore src/main.sh

# Unstage a file (keep the change)
git restore --staged src/main.sh

# Undo last commit, keep changes staged
git reset --soft HEAD~1

# Undo last commit, unstage changes
git reset HEAD~1

# Undo last commit, discard all changes (destructive)
git reset --hard HEAD~1

# Safely undo a pushed commit (creates new commit)
git revert a1b2c3d

# Recover a "lost" commit via reflog
git reflog
git reset --hard HEAD@{2}`,
    output: ["Revert \"feat: add log rotation\"", "This reverts commit a1b2c3d.", "[main e9f0a1b] Revert \"feat: add log rotation\""],
  },
  {
    id: "scripting",
    label: "git in scripts",
    color: "#e5c07b",
    filename: "deploy.sh",
    role: "In scripts, use git for branch checks, clean-tree gates, build IDs (rev-parse, describe), and changelog data. Exit codes and --porcelain output are stable enough for shell if tests.",
    attrs: [
      { k: "git rev-parse HEAD", v: "Print the full SHA of HEAD — use for tagging builds and deployment records" },
      { k: "git status --porcelain", v: "Machine-readable status output — empty string means clean working tree" },
      { k: "git describe", v: "Human-readable version string from nearest tag: v1.2.0-3-ga1b2c3d" },
      { k: "git log --format", v: "Extract specific fields (hash, author, subject) for changelogs and reports" },
    ],
    linksLabel: "uses concepts from",
    links: ["history", "remotes", "branching"],
    code: `#!/bin/bash
set -euo pipefail

BRANCH=\$(git rev-parse --abbrev-ref HEAD)
COMMIT=\$(git rev-parse --short HEAD)
VERSION=\$(git describe --tags --always)

# Gate: only deploy from main
if [ "\$BRANCH" != "main" ]; then
  echo "[ERR] Deploy only allowed from main (on: \$BRANCH)"
  exit 1
fi

# Gate: require clean working tree
if ! git status --porcelain | grep -q "^\$"; then
  echo "[ERR] Uncommitted changes — aborting deploy"
  git status --short
  exit 1
fi

# Tag the release
git tag -a "v\${VERSION}" -m "Deploy at \$(date +%F)"
git push origin "v\${VERSION}"

echo "[OK] Deploying \$VERSION from \$COMMIT on \$BRANCH"`,
    output: ["[OK] Deploying v1.4.2-0-gc4d5e6f from c4d5e6f on main"],
  },
  {
    id: "submodules",
    label: "submodules",
    color: "#56b6c2",
    filename: "terminal",
    role: "A submodule nests another repo at a specific commit. The parent stores a path and SHA, not a copy of every file—good for pinning shared libs or infra repos and updating them deliberately.",
    attrs: [
      { k: ".gitmodules", v: "Config file tracking each submodule's path and remote URL — committed into the parent repo" },
      { k: "detached HEAD", v: "Submodules always check out a specific commit, not a branch — they sit in detached HEAD state" },
      { k: "git add <path>", v: "Staging a submodule path records the commit SHA pointer, not the submodule's file contents" },
      { k: "--recurse-submodules", v: "Flag available on clone, pull, fetch, and checkout to cascade operations into submodules" },
      { k: "git submodule update", v: "Check out the commit the parent repo currently points to — the most common daily operation" },
      { k: "git submodule foreach", v: "Run an arbitrary shell command inside every submodule — useful for batch operations in CI" },
    ],
    linksLabel: "works with",
    links: ["remotes", "scripting", "history"],
    code: `# Add a submodule to an existing repo
git submodule add git@github.com:org/shared-lib.git libs/shared
# Creates: .gitmodules entry + libs/shared/ directory
git commit -m "chore: add shared-lib as submodule"

# Clone a repo that contains submodules
git clone --recurse-submodules git@github.com:org/parent.git

# If you cloned without --recurse-submodules
git submodule init
git submodule update

# One-liner equivalent
git submodule update --init --recursive

# Update a submodule to its remote's latest commit
cd libs/shared
git fetch origin
git checkout main
cd ../..
git add libs/shared
git commit -m "chore: bump shared-lib to latest main"

# Pull parent + update all submodules in one step
git pull --recurse-submodules

# Run a command in every submodule
git submodule foreach 'git fetch origin && echo "fetched \$name"'

# Remove a submodule cleanly
git submodule deinit -f libs/shared
git rm -f libs/shared
rm -rf .git/modules/libs/shared`,
    output: [
      "Cloning into '/parent/libs/shared'...",
      "Submodule 'libs/shared' (git@github.com:org/shared-lib.git) registered",
      "Submodule path 'libs/shared': checked out 'a1b2c3d'",
      "",
      "# after bump:",
      "[main f7e6d5c] chore: bump shared-lib to latest main",
      " 1 file changed, 1 insertion(+), 1 deletion(-)",
    ],
  },
];

const FLOW_ORDER = ["basics", "staging", "branching", "merge", "rebase", "remotes", "tags-config", "history", "undoing", "submodules", "scripting"];

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default function GitExplorer() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("basics");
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

        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

        @media (max-width: 700px) {
          .two-col  { grid-template-columns: 1fr !important; }
          .grid-3   { grid-template-columns: 1fr !important; }
          .demo-col { grid-template-columns: 1fr !important; }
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
              <button type="button" className="back-link" onClick={() => navigate("/")}>← home</button>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.border2 }}>/</span>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: "#f0ab48" }}>git</span>
            </div>

            <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "#f0ab48", marginBottom: "1rem" }}>
              Bash · Version Control · git
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.8rem)", fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "0.8rem" }}>
              <span style={{ color: "#f0ab48" }}>git</span> explorer
            </h1>
            <p style={{ fontSize: "1rem", color: T.muted, maxWidth: "60ch", fontWeight: 300 }}>
              From init to deploy. Click any concept to see how git's staging model, branching, remotes, and history tools fit together — with a live commit graph to explore.
            </p>

            {/* page tabs */}
            <div style={{ display: "flex", gap: 8, marginTop: "1.5rem" }}>
              <button className="nav-tab" onClick={() => setPage("explorer")}
                style={page === "explorer" ? { background: "rgba(240,171,72,0.12)", borderColor: "#f0ab48", color: "#f0ab48" } : {}}>
                concepts
              </button>
              <button className="nav-tab" onClick={() => setPage("demo")}
                style={page === "demo" ? { background: "rgba(240,171,72,0.12)", borderColor: "#f0ab48", color: "#f0ab48" } : {}}>
                live demo
              </button>
            </div>
          </header>

          {/* ══════════════════════ LIVE DEMO PAGE ══════════════════════ */}
          {page === "demo" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <div style={{ marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.4rem" }}>Interactive commit graph</h2>
                <p style={{ color: T.muted, fontSize: "0.9rem", fontWeight: 300 }}>
                  Click any commit to see context-aware git commands for that point in history. Switch between log, diff, reset, and stash to explore what each does.
                </p>
              </div>
              <LiveDemo />

              {/* cheat-sheet strip */}
              <div style={{ marginTop: 24 }}>
                <div className="prose-eyebrow" style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
                  essential daily commands
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8 }}>
                  {[
                    { label: "Morning sync", cmd: "git pull --rebase origin main", note: "Start of day — update without merge commits" },
                    { label: "Start a feature", cmd: "git switch -c feature/my-thing", note: "Branch off main immediately" },
                    { label: "Interactive stage", cmd: "git add -p", note: "Review every hunk before committing" },
                    { label: "Tag a release", cmd: 'git tag -a v1.4.2 -m "Release v1.4.2"', note: "Annotated tags are best for releases" },
                    { label: "Set git identity", cmd: 'git config --global user.name "Mo"', note: "Set the commit author name" },
                    { label: "Set git email", cmd: 'git config --global user.email "mo@team.dev"', note: "Set the commit author email" },
                    { label: "Add a log alias", cmd: 'git config --global alias.lg "log --oneline --graph --all"', note: "Create a reusable history shortcut" },
                    { label: "Safe undo last commit", cmd: "git reset --soft HEAD~1", note: "Un-commit but keep changes staged" },
                    { label: "Find a regression", cmd: "git log -S 'the_bug_string' --oneline", note: "Pickaxe search through history" },
                    { label: "Deploy gate", cmd: "git status --porcelain | grep -q '^$'", note: "Check clean working tree in scripts" },
                  ].map(item => (
                    <div
                      key={item.label}
                      style={{ background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 8, padding: "10px 14px", cursor: "default", transition: "border-color .15s" }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = "#f0ab48"}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                    >
                      <div style={{ fontFamily: T.mono, fontSize: 11, color: "#f0ab48", marginBottom: 3 }}>{item.label}</div>
                      <div style={{ fontFamily: T.mono, fontSize: 11, color: T.muted, marginBottom: 3 }}>{item.cmd}</div>
                      <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim }}>{item.note}</div>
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
                    git_explorer — click a concept to explore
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
                            terminal output
                          </div>
                          {active.output.map((line, i) => (
                            <div key={i} style={{
                              fontFamily: T.mono, fontSize: 11, lineHeight: 1.8,
                              color: line.startsWith("[OK]") ? "#28c840"
                                : line.startsWith("[ERR]") ? "#e06c75"
                                  : line.startsWith("+") ? "#3ecb8a"
                                    : line.startsWith("-") ? "#e06c75"
                                      : line.startsWith("*") || line.startsWith("|") ? "#7896f5"
                                        : line.startsWith("$") ? T.dim
                                          : "#7a9ec2",
                            }}>{line}</div>
                          ))}
                        </div>

                        {/* try in demo */}
                        <button
                          onClick={() => setPage("demo")}
                          style={{
                            marginTop: 10, width: "100%", padding: "7px 0",
                            fontFamily: T.mono, fontSize: 11, cursor: "pointer",
                            background: "rgba(240,171,72,0.07)",
                            border: `0.5px solid rgba(240,171,72,0.3)`,
                            borderRadius: 6, color: "#f0ab48",
                            transition: "all .15s", letterSpacing: "0.04em",
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(240,171,72,0.14)"; e.currentTarget.style.borderColor = "#f0ab48"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(240,171,72,0.07)"; e.currentTarget.style.borderColor = "rgba(240,171,72,0.3)"; }}
                        >
                          explore in the live graph →
                        </button>
                      </div>
                    </div>

                    {/* Code panel */}
                    <CodePanel code={active.code} filename={active.filename} tag={active.label} tagColor={active.color} />
                  </div>

                  {/* Flow bar */}
                  <div style={{ marginTop: 14, padding: "12px 14px", border: `0.5px solid ${T.border}`, borderRadius: 10, background: T.surface2 }}>
                    <div style={{ fontFamily: T.mono, fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.dim, marginBottom: 9 }}>
                      typical workflow order — click to jump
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
                  Eleven concepts, one workflow
                </h2>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75 }}>
                  Git's model is built around three areas — the working tree, the staging index, and committed history — and the commands that move changes between them. Once that model clicks, every other command becomes predictable: you always know where your changes are.
                </p>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75, marginTop: "0.6rem" }}>
                  In CI/CD the most useful idiom is{" "}
                  <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>
                    git status --porcelain
                  </code>
                  {" "}combined with{" "}
                  <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#f0ab48", background: "rgba(240,171,72,0.1)", padding: "1px 5px", borderRadius: 3 }}>
                    grep -q
                  </code>
                  {" "}— a machine-readable, scriptable way to gate deployments on a clean working tree.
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
                      { icon: "|", color: "#3ecb8a", label: "grep explorer →", sub: "Filter git log output with grep in pipes", to: "/grep" },
                      { icon: "#!", color: "#7896f5", label: "bash concepts →", sub: "Scripting patterns used in git hooks and CI", to: "/bash" },
                      { icon: "ci", color: "#e8663d", label: ".gitlab-ci.yml →", sub: "git variables power CI workflow and job rules", to: "/gitlab-ci" },
                      { icon: "sa", color: "#c792ea", label: "sed & awk →", sub: "sed -i for token replacement in git hooks", to: "/sed-awk" },
                      { icon: ".*", color: "#f0ab48", label: "regex explorer →", sub: "git log --grep and pathspec pattern matching", to: "/regex" },
                    ].map(item => (
                      <Link key={item.label} to={item.to}
                        style={{ display: "inline-flex", alignItems: "center", gap: 12, background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 10, padding: "12px 16px", cursor: "pointer", transition: "border-color .15s", textDecoration: "none", color: "inherit" }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = item.color}
                        onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                      >
                        <span style={{ fontFamily: T.mono, fontSize: 18, color: item.color, lineHeight: 1, flexShrink: 0 }}>{item.icon}</span>
                        <div>
                          <div style={{ fontFamily: T.mono, fontSize: 12, fontWeight: 500, color: item.color, marginBottom: 2 }}>{item.label}</div>
                          <div style={{ fontSize: "0.78rem", color: T.muted, fontWeight: 300 }}>{item.sub}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* bottom back link */}
                <div style={{ marginTop: "3rem", paddingTop: "2rem", borderTop: `1px solid ${T.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <button type="button" className="back-link" onClick={() => navigate("/")}>← back to home</button>
                  <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.08em" }}>bash · version control · git</div>
                </div>
              </section>

            </div>
          )}

        </div>
      </div>
    </>
  );
}
