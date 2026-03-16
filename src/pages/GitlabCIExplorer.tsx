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
   YAML SYNTAX HIGHLIGHTER
   Handles YAML keys, strings, booleans, anchors, aliases, CI keywords
───────────────────────────────────────────────────────────────────────────── */
const SYN = {
  comment:  "#454e62",
  string:   "#3ecb8a",
  keyword:  "#7baaf7",   // CI top-level keywords
  key:      "#9cdcfe",   // YAML keys
  value:    "#c8cfe8",   // plain values
  bool:     "#c792ea",   // true/false/null
  anchor:   "#f0ab48",   // & anchors and * aliases
  var:      "#56b6c2",   // $CI_* variables
  flag:     "#e5c07b",   // stage names / special tokens
  num:      "#d19a66",
  dim:      "#404859",   // punctuation (e.g. colon)
};

const CI_KEYWORDS = new Set([
  "stages","image","services","variables","cache","artifacts","before_script",
  "after_script","script","rules","when","allow_failure","needs","dependencies",
  "extends","include","trigger","workflow","default","retry","timeout","tags",
  "environment","coverage","parallel","pages","interruptible","resource_group",
  "job","template","project","ref","file","local","remote","component",
]);

const YAML_RE = /(#[^\n]*)|(\"(?:[^\"\\]|\\.)*\"|\'(?:[^\'\\]|\\.)*\')|(\&[\w-]+|\*[\w-]+)|(\$[\w{][^\s,}]*)|(!reference\s*\[[^\]]*\])|(\b(?:true|false|null|on|off)\b)|(\b\d+\b)/g;

function tokenizeYaml(line) {
  if (line === undefined || line === null) return [];
  const str = String(line);

  // Full-line comment
  if (/^\s*#/.test(str)) return [{ color: SYN.comment, text: str, italic: true }];

  // Check if this is a key line: "  key:" or "key:"
  const keyMatch = str.match(/^(\s*)([\w.-]+)(\s*:)(.*)/);
  if (keyMatch) {
    const [, indent, key, colon, rest] = keyMatch;
    const keyColor = CI_KEYWORDS.has(key) ? SYN.keyword : SYN.key;
    const restTokens = tokenizeYamlValue(rest);
    return [
      { color: SYN.value, text: indent },
      { color: keyColor,  text: key },
      { color: SYN.dim,   text: colon },
      ...restTokens,
    ];
  }

  // List item "  - value"
  const listMatch = str.match(/^(\s*-\s*)(.*)/);
  if (listMatch) {
    const [, bullet, rest] = listMatch;
    return [
      { color: SYN.dim, text: bullet },
      ...tokenizeYamlValue(rest),
    ];
  }

  return tokenizeYamlValue(str);
}

function tokenizeYamlValue(str) {
  if (!str) return [];
  const result = [];
  let last = 0, m;
  YAML_RE.lastIndex = 0;
  while ((m = YAML_RE.exec(str)) !== null) {
    if (m.index > last) result.push({ color: SYN.value, text: str.slice(last, m.index) });
    const tok = m[0];
    let color = SYN.value, italic = false;
    if      (m[1]) { color = SYN.comment; italic = true; }
    else if (m[2]) { color = SYN.string; }
    else if (m[3]) { color = SYN.anchor; }
    else if (m[4]) { color = SYN.var; }
    else if (m[5]) { color = SYN.anchor; }
    else if (m[6]) { color = SYN.bool; }
    else if (m[7]) { color = SYN.num; }
    result.push({ color, text: tok, italic });
    last = m.index + tok.length;
  }
  if (last < str.length) result.push({ color: SYN.value, text: str.slice(last) });
  return result;
}

function HighlightedLine({ line }) {
  const tokens = tokenizeYaml(line);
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
   LIVE PIPELINE DEMO — visual pipeline builder
───────────────────────────────────────────────────────────────────────────── */
const PIPELINE_PRESETS = [
  {
    id: "basic",
    label: "Basic pipeline",
    branch: "main",
    tag: false,
    mr: false,
    stages: [
      { name: "test",   jobs: [{ name: "unit-tests", status: "success", when: "always" }, { name: "lint", status: "success", when: "always" }] },
      { name: "build",  jobs: [{ name: "build-image", status: "success", when: "on_success" }] },
      { name: "deploy", jobs: [{ name: "deploy-prod", status: "success", when: "manual" }] },
    ],
  },
  {
    id: "mr",
    label: "Merge request",
    branch: "feature/my-thing",
    tag: false,
    mr: true,
    stages: [
      { name: "test",  jobs: [{ name: "unit-tests", status: "success", when: "always" }, { name: "lint", status: "success", when: "always" }] },
      { name: "build", jobs: [{ name: "build-image", status: "success", when: "on_success" }] },
      { name: "deploy", jobs: [{ name: "deploy-prod", status: "skipped", when: "manual", note: "skipped — not on main" }] },
    ],
  },
  {
    id: "tag",
    label: "Tag push",
    branch: "v1.4.2",
    tag: true,
    mr: false,
    stages: [
      { name: "test",    jobs: [{ name: "unit-tests", status: "success", when: "always" }] },
      { name: "build",   jobs: [{ name: "build-image", status: "success", when: "on_success" }] },
      { name: "release", jobs: [{ name: "publish-chart", status: "success", when: "on_success" }, { name: "deploy-prod", status: "success", when: "on_success" }] },
    ],
  },
  {
    id: "failed",
    label: "Build failure",
    branch: "fix/broken",
    tag: false,
    mr: true,
    stages: [
      { name: "test",   jobs: [{ name: "unit-tests", status: "failed", when: "always" }, { name: "lint", status: "success", when: "always" }] },
      { name: "build",  jobs: [{ name: "build-image", status: "skipped", when: "on_success", note: "skipped — test stage failed" }] },
      { name: "deploy", jobs: [{ name: "deploy-prod", status: "skipped", when: "manual", note: "skipped — upstream failed" }] },
    ],
  },
];

const STATUS_COLORS = {
  success: "#28c840",
  failed:  "#e06c75",
  skipped: "#404859",
  running: "#f0ab48",
  manual:  "#7896f5",
  pending: "#7a8499",
};

const STATUS_ICONS = {
  success: "✓",
  failed:  "✕",
  skipped: "○",
  running: "◎",
  manual:  "▶",
  pending: "◌",
};

function JobBadge({ job }) {
  const color = STATUS_COLORS[job.status] || T.muted;
  return (
    <div style={{
      padding: "6px 10px", borderRadius: 6,
      border: `0.5px solid ${color}40`,
      background: `${color}12`,
      marginBottom: 5,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ color, fontSize: 11, lineHeight: 1, fontWeight: 600 }}>{STATUS_ICONS[job.status]}</span>
        <span style={{ fontFamily: T.mono, fontSize: 11, color: job.status === "skipped" ? T.dim : T.text }}>{job.name}</span>
        {job.status === "manual" && (
          <span style={{ fontFamily: T.mono, fontSize: 9, color: "#7896f5", background: "#7896f526", border: "0.5px solid #7896f5", borderRadius: 4, padding: "1px 5px", marginLeft: "auto" }}>manual</span>
        )}
      </div>
      {job.note && (
        <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, marginTop: 3, paddingLeft: 17 }}>{job.note}</div>
      )}
    </div>
  );
}

function LiveDemo() {
  const [preset, setPreset] = useState("basic");
  const current = PIPELINE_PRESETS.find(p => p.id === preset);

  const yaml = preset === "basic" ? `workflow:
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: always
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
      when: always

stages:
  - test
  - build
  - deploy

unit-tests:
  stage: test
  script:
    - pytest tests/

lint:
  stage: test
  script:
    - flake8 src/

build-image:
  stage: build
  needs: [unit-tests, lint]
  script:
    - docker build -t app:latest .

deploy-prod:
  stage: deploy
  when: manual
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'` :
  preset === "mr" ? `workflow:
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'

stages: [test, build, deploy]

unit-tests:
  stage: test
  script: [pytest tests/]

build-image:
  stage: build
  script: [docker build -t app:latest .]

deploy-prod:
  stage: deploy
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: manual
    - when: never      # skip on all MR pipelines` :
  preset === "tag" ? `workflow:
  rules:
    - if: '$CI_COMMIT_TAG'

stages: [test, build, release]

unit-tests:
  stage: test
  script: [pytest tests/]

build-image:
  stage: build
  script:
    - docker build -t app:$CI_COMMIT_TAG .

publish-chart:
  stage: release
  script:
    - helm package chart/
    - helm push chart/ oci://registry.io

deploy-prod:
  stage: release
  needs: [publish-chart]
  script:
    - helm upgrade --install app chart/` :
  `# unit-tests fails → downstream skipped

unit-tests:
  stage: test
  script:
    - pytest tests/         # exits 1

build-image:
  stage: build
  needs: [unit-tests]   # blocked
  script:
    - docker build .

# build-image is skipped because
# unit-tests failed and when: on_success
# is the implicit default`;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>

      {/* Left: pipeline graph */}
      <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>pipeline graph</span>
          <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: "0.5px solid #e8663d", color: "#e8663d", background: "#e8663d1e" }}>GitLab CI</span>
        </div>

        {/* preset selector */}
        <div style={{ display: "flex", gap: 5, padding: "10px 12px", borderBottom: `0.5px solid ${T.border}`, flexWrap: "wrap" }}>
          {PIPELINE_PRESETS.map(p => (
            <button key={p.id} onClick={() => setPreset(p.id)} style={{
              fontFamily: T.mono, fontSize: 11, padding: "4px 10px", borderRadius: 5,
              border: `0.5px solid ${preset === p.id ? "#e8663d" : T.border2}`,
              background: preset === p.id ? "#e8663d1e" : "transparent",
              color: preset === p.id ? "#e8663d" : T.muted,
              cursor: "pointer", transition: "all .15s",
            }}>{p.label}</button>
          ))}
        </div>

        {/* context strip */}
        <div style={{ padding: "8px 12px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2, display: "flex", gap: 16, flexWrap: "wrap" }}>
          {[
            { k: "branch", v: current.branch },
            { k: "tag",    v: current.tag ? "yes" : "no" },
            { k: "source", v: current.mr ? "merge_request_event" : "push" },
          ].map(item => (
            <div key={item.k} style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span style={{ fontFamily: T.mono, fontSize: 10, color: T.dim }}>{item.k}</span>
              <span style={{ fontFamily: T.mono, fontSize: 10, color: item.k === "branch" ? "#7896f5" : item.v === "yes" ? "#3ecb8a" : item.v === "merge_request_event" ? "#c792ea" : T.muted }}>{item.v}</span>
            </div>
          ))}
        </div>

        {/* stages */}
        <div style={{ padding: "12px 10px", display: "flex", gap: 8, overflowX: "auto" }}>
          {current.stages.map((stage, si) => (
            <div key={stage.name} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <div style={{ minWidth: 130 }}>
                <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 8, paddingLeft: 2 }}>{stage.name}</div>
                {stage.jobs.map(job => <JobBadge key={job.name} job={job} />)}
              </div>
              {si < current.stages.length - 1 && (
                <div style={{ paddingTop: 28, color: T.dim, fontFamily: T.mono, fontSize: 14, flexShrink: 0 }}>→</div>
              )}
            </div>
          ))}
        </div>

        {/* legend */}
        <div style={{ padding: "8px 12px", borderTop: `0.5px solid ${T.border}`, display: "flex", gap: 12, flexWrap: "wrap" }}>
          {Object.entries(STATUS_ICONS).map(([s, icon]) => (
            <span key={s} style={{ fontFamily: T.mono, fontSize: 10, color: STATUS_COLORS[s], display: "flex", alignItems: "center", gap: 4 }}>
              {icon} {s}
            </span>
          ))}
        </div>
      </div>

      {/* Right: generated YAML */}
      <div style={{ border: `0.5px solid ${T.border}`, borderRadius: 10, overflow: "hidden", background: "#0a0c10" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 13px", borderBottom: `0.5px solid ${T.border}`, background: T.surface2 }}>
          <span style={{ fontFamily: T.mono, fontSize: 11, color: T.muted }}>.gitlab-ci.yml</span>
          <span style={{ fontFamily: T.mono, fontSize: 10, padding: "2px 8px", borderRadius: 8, border: "0.5px solid #3ecb8a", color: "#3ecb8a", background: "#3ecb8a1e" }}>yaml</span>
        </div>
        <pre style={{ padding: "14px 16px", fontFamily: T.mono, fontSize: 12, lineHeight: 1.85, overflowX: "auto", overflowY: "auto", whiteSpace: "pre", margin: 0, background: "transparent", maxHeight: 420 }}>
          {yaml.split("\n").map((line, i) => <div key={i}><HighlightedLine line={line} /></div>)}
        </pre>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   DATA
───────────────────────────────────────────────────────────────────────────── */
const SECTIONS = [
  {
    id: "structure",
    label: "structure",
    color: "#e8663d",
    filename: ".gitlab-ci.yml",
    role: "Pipelines are defined in .gitlab-ci.yml at the repo root. A few top-level keys are special (stages, image, workflow, include, …). Any other top-level key names a job—tests, builds, deploys—unless it starts with . for a hidden template.",
    attrs: [
      { k: "stages",         v: "Ordered list of stage names. Jobs in the same stage run in parallel; stages run sequentially" },
      { k: "image",          v: "Default Docker image for all jobs. Can be overridden per job" },
      { k: "variables",      v: "Global CI/CD variables available to all jobs. Merged with per-job variables" },
      { k: "default",        v: "Default values for job keywords — before_script, image, cache, etc" },
      { k: "workflow",       v: "Controls when an entire pipeline is created vs skipped. Evaluated before any job runs" },
      { k: "include",        v: "Pull in external YAML files — local paths, remote URLs, or GitLab templates" },
    ],
    linksLabel: "foundation for",
    links: ["jobs", "workflow", "includes"],
    code: `# .gitlab-ci.yml — top-level structure

stages:
  - test
  - build
  - deploy

image: python:3.12-slim

variables:
  REGISTRY: registry.gitlab.com/org/app
  DEPLOY_ENV: staging

default:
  before_script:
    - pip install -r requirements.txt
  retry:
    max: 2
    when: runner_system_failure

include:
  - local: .gitlab/ci/deploy.yml
  - template: Security/SAST.gitlab-ci.yml`,
    output: [
      "Pipeline created",
      "Stage order: test → build → deploy",
      "Default image: python:3.12-slim",
      "2 includes merged into config",
    ],
  },
  {
    id: "jobs",
    label: "jobs",
    color: "#7896f5",
    filename: ".gitlab-ci.yml",
    role: "A job is one runnable step (unit tests, Docker build, deploy). Each job is a top-level mapping with a name you choose; it must include script: with shell commands. Jobs usually run in the image you set (or the default image) on a runner.",
    attrs: [
      { k: "script",         v: "Required. List of shell commands to run. Non-zero exit code fails the job" },
      { k: "stage",          v: "Which stage this job belongs to. Defaults to 'test' if omitted" },
      { k: "when",           v: "on_success (default), always, never, manual, delayed — controls when the job runs" },
      { k: "allow_failure",  v: "true — job can fail without failing the pipeline. Shown as a warning" },
      { k: "needs",          v: "DAG — run this job as soon as its named dependencies finish, ignoring stage order" },
      { k: "artifacts",      v: "Files to preserve and pass between jobs or download from the UI after the pipeline" },
      { k: "cache",          v: "Directories to cache between pipeline runs — keyed by branch, lock file hash, etc" },
    ],
    linksLabel: "uses",
    links: ["structure", "rules", "templates"],
    code: `unit-tests:
  stage: test
  script:
    - pytest tests/ --cov=src --cov-report=xml
  coverage: '/TOTAL.*\s+(\d+%)$/'
  artifacts:
    reports:
      coverage_report:
        coverage_format: cobertura
        path: coverage.xml
    expire_in: 1 week

build-image:
  stage: build
  needs: [unit-tests]          # DAG — don't wait for full test stage
  image: docker:24
  services:
    - docker:24-dind
  script:
    - docker build -t $REGISTRY:$CI_COMMIT_SHORT_SHA .
    - docker push $REGISTRY:$CI_COMMIT_SHORT_SHA
  cache:
    key: docker-layer-$CI_COMMIT_REF_SLUG
    paths: [.docker-cache/]`,
    output: [
      "unit-tests   passed  (coverage: 84%)",
      "build-image  passed  (started immediately via needs)",
      "Artifact: coverage.xml — expires in 1 week",
    ],
  },
  {
    id: "workflow",
    label: "workflow rules",
    color: "#c792ea",
    filename: ".gitlab-ci.yml",
    role: "workflow: runs before any job. Its rules decide whether GitLab should create a pipeline for this event at all. Rules are read in order; the first match applies. If you omit workflow, GitLab may run both push and merge-request pipelines—often duplicating work on MRs.",
    attrs: [
      { k: "rules: - if:",   v: "Predicate expression using CI variables. First true rule wins" },
      { k: "when: always",   v: "Create the pipeline — the affirmative action" },
      { k: "when: never",    v: "Do not create the pipeline — acts as an explicit skip" },
      { k: "auto_cancel",    v: "on_new_commit: interruptible — cancel older running pipelines when a new push arrives" },
      { k: "$CI_COMMIT_TAG", v: "Set when the pipeline was triggered by a tag push. Use to gate release jobs" },
      { k: "$CI_PIPELINE_SOURCE", v: "push, merge_request_event, schedule, api, trigger, parent_pipeline, web" },
    ],
    linksLabel: "governs",
    links: ["rules", "structure", "includes"],
    code: `workflow:
  auto_cancel:
    on_new_commit: interruptible   # cancel stale MR pipelines
  rules:
    # Run on merge request pipelines
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
      when: always
    # Run on main branch pushes
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: always
    # Run on tag pushes (releases)
    - if: '$CI_COMMIT_TAG'
      when: always
    # Run scheduled pipelines
    - if: '$CI_PIPELINE_SOURCE == "schedule"'
      when: always
    # Skip everything else (e.g. feature branch direct pushes)
    - when: never`,
    output: [
      "push to feature/xyz   → pipeline skipped (no match)",
      "push to main          → pipeline created",
      "new MR opened         → pipeline created",
      "tag v1.4.2 pushed     → pipeline created",
      "scheduled trigger     → pipeline created",
    ],
  },
  {
    id: "rules",
    label: "job rules",
    color: "#3ecb8a",
    filename: ".gitlab-ci.yml",
    role: "Per-job rules: decide whether this job appears in the pipeline and whether it runs automatically, is manual, or is skipped. They replace only/except and can use CI variables, regex on branches/tags, and changed-file paths.",
    attrs: [
      { k: "if",             v: "Evaluated as a boolean expression. CI variables, ==, !=, =~, !~, &&, ||, null checks" },
      { k: "changes",        v: "Include this job only if any of the listed file globs changed since the last commit" },
      { k: "exists",         v: "Include this job only if the listed file paths exist in the repository" },
      { k: "when",           v: "What state to add the job in: on_success, always, never, manual, delayed" },
      { k: "variables",      v: "Set job-level variables when this rule matches — useful for env-specific config" },
      { k: "allow_failure",  v: "Combine with when: manual to add a non-blocking manual trigger" },
    ],
    linksLabel: "used in",
    links: ["jobs", "workflow", "conditionals"],
    code: `deploy-staging:
  stage: deploy
  script:
    - helm upgrade --install app chart/ -f values/staging.yaml
  rules:
    # Auto-deploy on main push
    - if: '$CI_COMMIT_BRANCH == "main"'
      when: on_success
    # Manual deploy from MR for preview
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
      when: manual
      allow_failure: true
    - when: never

deploy-prod:
  stage: deploy
  script:
    - helm upgrade --install app chart/ -f values/prod.yaml
  rules:
    # Only on version tags, only manual
    - if: '$CI_COMMIT_TAG =~ /^v[0-9]+\.[0-9]+\.[0-9]+$/'
      when: manual
    - when: never`,
    output: [
      "push to main    → deploy-staging: auto  | deploy-prod: absent",
      "MR pipeline     → deploy-staging: manual | deploy-prod: absent",
      "tag v1.4.2      → deploy-staging: absent | deploy-prod: manual",
    ],
  },
  {
    id: "conditionals",
    label: "conditionals",
    color: "#f0ab48",
    filename: ".gitlab-ci.yml",
    role: "Conditions in if: use GitLab’s expression syntax: ==, =~, &&, ||, and checks for null. Built-in CI_* variables describe the run—branch, tag, MR info, commit message, pipeline source—so you can branch logic without shell code.",
    attrs: [
      { k: "== / !=",        v: "Exact string match. Always quote the right-hand side: == \"main\"" },
      { k: "=~ / !~",        v: "Regex match against a variable value: $CI_COMMIT_TAG =~ /^v\\d+/" },
      { k: "&& / ||",        v: "Logical AND / OR. Evaluated left to right with standard short-circuit rules" },
      { k: "null check",     v: "$VAR == null matches unset or empty variables — useful for optional inputs" },
      { k: "$CI_COMMIT_BRANCH",   v: "Name of the branch for push pipelines. Null in tag/MR pipelines" },
      { k: "$CI_MERGE_REQUEST_*", v: "Set of variables only present in merge_request_event pipelines" },
      { k: "$CI_COMMIT_MESSAGE",  v: "Full commit message — useful for skip tokens like [skip ci]" },
    ],
    linksLabel: "used in",
    links: ["workflow", "rules", "templates"],
    code: `# Branch equals exact string
- if: '$CI_COMMIT_BRANCH == "main"'

# Branch is one of several values
- if: '$CI_COMMIT_BRANCH == "main" || $CI_COMMIT_BRANCH == "develop"'

# Protected branch AND not a schedule
- if: '$CI_COMMIT_REF_PROTECTED == "true" && $CI_PIPELINE_SOURCE != "schedule"'

# Tag matches semver pattern
- if: '$CI_COMMIT_TAG =~ /^v[0-9]+\.[0-9]+\.[0-9]+$/'

# Commit message does NOT contain [skip deploy]
- if: '$CI_COMMIT_MESSAGE !~ /\[skip deploy\]/'

# MR targeting main from a hotfix branch
- if: >-
    $CI_PIPELINE_SOURCE == "merge_request_event" &&
    $CI_MERGE_REQUEST_TARGET_BRANCH_NAME == "main"

# Variable is not set (null check)
- if: '$DEPLOY_TOKEN == null'
  when: never`,
    output: [
      "push to main, no [skip deploy]  → rule 1 + rule 4 match",
      "push to feature/xyz             → no rules match → job absent",
      "tag v2.0.0                      → regex rule matches",
      "MR to main from hotfix/urgent   → MR rule matches",
    ],
  },
  {
    id: "templates",
    label: "templates & extends",
    color: "#e5c07b",
    filename: ".gitlab-ci.yml",
    role: "Reuse config two ways: extends: deep-merges named jobs into another job (GitLab-native, works with include). YAML anchors (&foo / *foo) copy blocks and are best for small repeated snippets in one file. Prefer extends: for real job templates.",
    attrs: [
      { k: ".hidden-job",    v: "Any key starting with a dot is ignored by the CI engine — use for template definitions" },
      { k: "extends:",       v: "Deep-merges the named job(s) into this job. Lists in script are replaced, not appended" },
      { k: "&anchor",        v: "YAML anchor — define a reusable block in place" },
      { k: "*alias",         v: "YAML alias — insert the anchored block. Shallow merge: overwrites the entire node" },
      { k: "<<: *alias",     v: "YAML merge key — merges keys from the alias, allowing local overrides" },
      { k: "!reference",     v: "GitLab-specific tag to reference a key from another job across included files" },
    ],
    linksLabel: "used with",
    links: ["includes", "jobs", "rules"],
    code: `# ── Dot-job templates ────────────────────────────

.base-deploy:
  image: bitnami/kubectl:latest
  before_script:
    - kubectl config use-context $KUBE_CONTEXT
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'

.notify-on-failure:
  after_script:
    - |
      curl -X POST $SLACK_WEBHOOK \
        -d '{"text":"Job $CI_JOB_NAME failed"}'

# ── Concrete jobs that extend templates ──────────

deploy-staging:
  extends: [.base-deploy, .notify-on-failure]
  stage: deploy
  script:
    - helm upgrade app chart/ -f values/staging.yaml
  variables:
    KUBE_CONTEXT: org/cluster:staging

deploy-prod:
  extends: .base-deploy
  stage: deploy
  script:
    - helm upgrade app chart/ -f values/prod.yaml
  when: manual`,
    output: [
      "deploy-staging  inherits: image, before_script, rules, after_script",
      "deploy-prod     inherits: image, before_script, rules",
      "when: manual    overrides inherited when from .base-deploy",
    ],
  },
  {
    id: "includes",
    label: "includes & components",
    color: "#56b6c2",
    filename: ".gitlab-ci.yml",
    role: "include: merges other YAML into this file—local paths, other projects, templates, or remote URLs. The Component entry loads versioned pieces from the GitLab catalog with typed inputs, which is the modern way to share reusable CI.",
    attrs: [
      { k: "include: local:",    v: "A path within the same repository. Re-evaluated on each pipeline run" },
      { k: "include: project:",  v: "A file from another GitLab project at a specific ref — the cross-repo sharing pattern" },
      { k: "include: template:", v: "A built-in GitLab template (SAST, DAST, Code Quality, Container Scanning, etc)" },
      { k: "include: remote:",   v: "A raw HTTP/HTTPS URL. No authentication — only for public resources" },
      { k: "include: component:",v: "A GitLab Catalog component with versioned inputs. The modern recommended approach" },
      { k: "inputs:",            v: "Typed parameters passed to a component or includeable template" },
    ],
    linksLabel: "used with",
    links: ["templates", "structure", "workflow"],
    code: `include:
  # Local split file
  - local: .gitlab/ci/test.yml

  # Shared config from another repo
  - project: org/ci-templates
    ref: main
    file: /templates/docker-build.yml

  # Built-in GitLab security template
  - template: Security/SAST.gitlab-ci.yml

  # GitLab Catalog component (modern)
  - component: gitlab.com/org/components/helm-deploy@1.2.0
    inputs:
      chart_path: chart/
      namespace: production
      values_file: values/prod.yaml
      environment: production

  # Remote YAML (public only, no auth)
  - remote: https://raw.githubusercontent.com/org/shared/main/ci.yml`,
    output: [
      "Merging 5 included configs into pipeline...",
      "local:     .gitlab/ci/test.yml          OK",
      "project:   org/ci-templates@main        OK",
      "template:  Security/SAST                OK",
      "component: helm-deploy@1.2.0            OK",
      "remote:    github.com/org/shared/ci.yml OK",
    ],
  },
];

const FLOW_ORDER = ["structure", "jobs", "workflow", "rules", "conditionals", "templates", "includes"];

/* ─────────────────────────────────────────────────────────────────────────────
   ROOT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
export default function GitlabCIExplorer() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("structure");
  const [page, setPage]         = useState("explorer");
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
            <div style={{ marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="back-link" onClick={() => navigate("/")}>← home</button>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.border2 }}>/</span>
              <Link className="back-link" to="/git" style={{ color: T.dim }}>git explorer</Link>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: T.border2 }}>/</span>
              <span style={{ fontFamily: T.mono, fontSize: 11, color: "#e8663d" }}>.gitlab-ci.yml</span>
            </div>

            <div style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.16em", textTransform: "uppercase", color: "#e8663d", marginBottom: "1rem" }}>
              GitLab CI/CD · Pipeline Configuration · Reference
            </div>
            <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.8rem)", fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "0.8rem" }}>
              <span style={{ color: "#e8663d" }}>.gitlab-ci.yml</span> explorer
            </h1>
            <p style={{ fontSize: "1rem", color: T.muted, maxWidth: "60ch", fontWeight: 300 }}>
              Components, templates, workflow rules, and conditionals — the complete picture of how a GitLab pipeline is declared, evaluated, and executed.
            </p>

            {/* tabs */}
            <div style={{ display: "flex", gap: 8, marginTop: "1.5rem" }}>
              <button className="nav-tab" onClick={() => setPage("explorer")}
                style={page === "explorer" ? { background: "rgba(232,102,61,0.12)", borderColor: "#e8663d", color: "#e8663d" } : {}}>
                concepts
              </button>
              <button className="nav-tab" onClick={() => setPage("demo")}
                style={page === "demo" ? { background: "rgba(232,102,61,0.12)", borderColor: "#e8663d", color: "#e8663d" } : {}}>
                pipeline demo
              </button>
            </div>
          </header>

          {/* ══════════════════════ DEMO PAGE ══════════════════════ */}
          {page === "demo" && (
            <div style={{ animation: "fadeIn .2s ease" }}>
              <div style={{ marginBottom: "1.5rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.4rem" }}>Interactive pipeline visualizer</h2>
                <p style={{ color: T.muted, fontSize: "0.9rem", fontWeight: 300 }}>
                  Select a trigger scenario to see how workflow rules and job rules determine which jobs run, which are skipped, and which require manual action.
                </p>
              </div>
              <LiveDemo />

              {/* CI variable reference strip */}
              <div style={{ marginTop: 24 }}>
                <div className="prose-eyebrow" style={{ fontFamily: T.mono, fontSize: "0.65rem", letterSpacing: "0.14em", textTransform: "uppercase", color: T.dim, display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
                  Essential CI_* variables
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 8 }}>
                  {[
                    { k: "$CI_COMMIT_BRANCH",          v: "Current branch name. Null for tag/MR pipelines" },
                    { k: "$CI_COMMIT_TAG",              v: "Tag name when triggered by a tag push. Otherwise null" },
                    { k: "$CI_PIPELINE_SOURCE",         v: "push, merge_request_event, schedule, trigger, api, web" },
                    { k: "$CI_COMMIT_SHORT_SHA",        v: "First 8 chars of the commit SHA — use for image tags" },
                    { k: "$CI_MERGE_REQUEST_IID",       v: "MR number — only set in merge_request_event pipelines" },
                    { k: "$CI_COMMIT_REF_PROTECTED",    v: '"true" if the branch/tag is protected' },
                    { k: "$CI_JOB_NAME",                v: "Name of the currently running job" },
                    { k: "$CI_PROJECT_PATH",            v: "namespace/project — useful in cross-project includes" },
                  ].map(item => (
                    <div key={item.k}
                      style={{ background: T.surface, border: `0.5px solid ${T.border}`, borderRadius: 8, padding: "10px 14px", transition: "border-color .15s" }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = "#56b6c2"}
                      onMouseLeave={e => e.currentTarget.style.borderColor = T.border}
                    >
                      <div style={{ fontFamily: T.mono, fontSize: 11, color: "#56b6c2", marginBottom: 3 }}>{item.k}</div>
                      <div style={{ fontSize: "0.78rem", color: T.muted, fontWeight: 300 }}>{item.v}</div>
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
                    gitlab_ci_explorer — click a concept to explore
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
                              <span style={{ fontFamily: T.mono, color: T.dim, minWidth: 110, flexShrink: 0 }}>{a.k}</span>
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
                            pipeline output
                          </div>
                          {active.output.map((line, i) => (
                            <div key={i} style={{
                              fontFamily: T.mono, fontSize: 11, lineHeight: 1.8,
                              color: line.includes("passed") || line.startsWith("[OK]") || line.includes("OK") ? "#28c840"
                                   : line.includes("failed") || line.startsWith("[ERR]") ? "#e06c75"
                                   : line.includes("skipped") ? T.dim
                                   : line.includes("manual") ? "#7896f5"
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
                            background: "rgba(232,102,61,0.07)",
                            border: "0.5px solid rgba(232,102,61,0.3)",
                            borderRadius: 6, color: "#e8663d",
                            transition: "all .15s", letterSpacing: "0.04em",
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = "rgba(232,102,61,0.14)"; e.currentTarget.style.borderColor = "#e8663d"; }}
                          onMouseLeave={e => { e.currentTarget.style.background = "rgba(232,102,61,0.07)"; e.currentTarget.style.borderColor = "rgba(232,102,61,0.3)"; }}
                        >
                          see it in the pipeline demo →
                        </button>
                      </div>
                    </div>

                    {/* Code panel */}
                    <CodePanel code={active.code} filename=".gitlab-ci.yml" tag={active.label} tagColor={active.color} />
                  </div>

                  {/* Flow bar */}
                  <div style={{ marginTop: 14, padding: "12px 14px", border: `0.5px solid ${T.border}`, borderRadius: 10, background: T.surface2 }}>
                    <div style={{ fontFamily: T.mono, fontSize: 10, letterSpacing: "0.1em", textTransform: "uppercase", color: T.dim, marginBottom: 9 }}>
                      evaluation order — click to jump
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
                  Seven layers, one pipeline
                </h2>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75 }}>
                  GitLab evaluates a pipeline in strict order: first it merges all <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#e8663d", background: "rgba(232,102,61,0.1)", padding: "1px 5px", borderRadius: 3 }}>include:</code> files into a single config, then it evaluates <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#e8663d", background: "rgba(232,102,61,0.1)", padding: "1px 5px", borderRadius: 3 }}>workflow:</code> rules to decide whether to create a pipeline at all, then for each job it evaluates <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#e8663d", background: "rgba(232,102,61,0.1)", padding: "1px 5px", borderRadius: 3 }}>rules:</code> to decide inclusion and state.
                </p>
                <p style={{ color: T.muted, fontSize: "0.92rem", fontWeight: 300, maxWidth: "72ch", lineHeight: 1.75, marginTop: "0.6rem" }}>
                  The most common source of pipeline confusion is duplicate pipelines on merge requests — a push pipeline and an MR pipeline both triggering. The fix is a <code style={{ fontFamily: T.mono, fontSize: "0.82em", color: "#e8663d", background: "rgba(232,102,61,0.1)", padding: "1px 5px", borderRadius: 3 }}>workflow:</code> block that explicitly allows only one source at a time.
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
                      { icon: "#!",  color: "#7896f5", label: "bash concepts →",  sub: "Script blocks and before_script use bash", to: "/bash" },
                      { icon: "git", color: "#f0ab48", label: "git explorer →",    sub: "CI variables mirror git branch, tag, SHA", to: "/git" },
                      { icon: "|",   color: "#3ecb8a", label: "grep explorer →",   sub: "Parsing pipeline logs and artifact files", to: "/grep" },
                      { icon: "sa",  color: "#c792ea", label: "sed & awk →",       sub: "awk & sed for config patching in CI scripts", to: "/sed-awk" },
                      { icon: ".*",  color: "#f0ab48", label: "regex explorer →",  sub: "=~ PCRE expressions in workflow and job rules", to: "/regex" },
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
                  <div style={{ fontFamily: T.mono, fontSize: 10, color: T.dim, letterSpacing: "0.08em" }}>gitlab ci/cd · pipeline configuration</div>
                </div>
              </section>

            </div>
          )}

        </div>
      </div>
    </>
  );
}
