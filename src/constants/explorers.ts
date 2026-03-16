export interface ExplorerItem {
  path: string;
  label: string;
  sub: string;
  color: string;
  icon: string;
}

export const EXPLORERS: ExplorerItem[] = [
  {
    path: '/bash',
    label: 'Bash concepts',
    sub: 'Shebang, variables, conditionals, loops, functions, pipes, exit codes',
    color: '#7896f5',
    icon: '#!',
  },
  {
    path: '/regex',
    label: 'Regex explorer',
    sub: 'Literals, classes, quantifiers, anchors, groups, flavors & live tester',
    color: '#f0ab48',
    icon: '.*',
  },
  {
    path: '/grep',
    label: 'grep explorer',
    sub: 'Flags, regex, pipes & interactive grep sandbox',
    color: '#3ecb8a',
    icon: '|',
  },
  {
    path: '/sed-awk',
    label: 'sed & awk explorer',
    sub: 'Stream editing, field processing & live CSV playground',
    color: '#c792ea',
    icon: 'sa',
  },
  {
    path: '/git',
    label: 'git explorer',
    sub: 'Init, stage, branch, merge, rebase, remotes & commit graph',
    color: '#f0ab48',
    icon: 'git',
  },
  {
    path: '/gitlab-ci',
    label: '.gitlab-ci.yml explorer',
    sub: 'Workflow rules, job rules, templates & pipeline demo',
    color: '#e8663d',
    icon: 'ci',
  },
];
