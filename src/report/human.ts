import { styleText } from 'node:util';
import { FINDING_EXPLANATIONS } from '../config/findingExplanations.js';
import { isLinkableRoute } from '../routes/parseRoutePath.js';
import type { Finding, PathData } from '../types.js';

// Greedy word-wrap into lines no wider than `width`, without mutation.
const wrap = (text: string, width: number): string[] =>
  text.split(' ').reduce<string[]>((lines, word) => {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= width) {
      return [...lines.slice(0, -1), `${last} ${word}`];
    }
    return [...lines, word];
  }, []);

const tagsFor = (route: PathData): string[] => {
  const tags: [active: boolean, label: string][] = [
    [route.segments.some((s) => s.kind === 'dynamic'), 'dynamic'],
    [route.segments.some((s) => s.kind === 'catchall'), 'catchall'],
    [route.inGroup, 'group'],
    [route.isLayout, 'layout'],
    [route.isSpecial, 'special'],
    [route.isApi, 'api'],
  ];
  return tags.filter(([active]) => active).map(([, label]) => label);
};

export const renderRoutes = (routes: PathData[]): string => {
  if (routes.length === 0) {
    return styleText('yellow', 'No routes found in app/.');
  }

  const width = Math.max(...routes.map((route) => route.pathname.length));
  const renderRoute = (route: PathData): string => {
    const tags = tagsFor(route);
    const suffix = tags.length > 0 ? styleText('dim', `  [${tags.join(', ')}]`) : '';
    return `  ${route.pathname.padEnd(width)}  ${styleText('dim', route.filePath)}${suffix}`;
  };

  const linkable = routes.filter(isLinkableRoute);
  const other = routes.filter((route) => !isLinkableRoute(route));

  const sections = [styleText('bold', `Routes (${routes.length})`)];
  if (linkable.length > 0) {
    sections.push(linkable.map(renderRoute).join('\n'));
  }
  if (other.length > 0) {
    const heading = styleText('dim', 'Not link targets (layouts, special files, API routes):');
    sections.push(`${heading}\n${other.map(renderRoute).join('\n')}`);
  }
  return sections.join('\n\n');
};

const plural = (count: number, word: string): string => `${word}${count === 1 ? '' : 's'}`;

const SEVERITY_LABEL: Record<Finding['severity'], string> = {
  error: styleText('red', 'error'),
  warn: styleText('yellow', 'warn'),
};

const renderFinding = (finding: Finding, explain: boolean): string => {
  const line = `  ${styleText('dim', finding.code)}  ${SEVERITY_LABEL[finding.severity]}  ${finding.message}`;
  if (!explain) {
    return line;
  }
  const explanation = wrap(FINDING_EXPLANATIONS[finding.code], 76)
    .map((wrapped) => styleText('dim', `      ${wrapped}`))
    .join('\n');
  return `${line}\n${explanation}`;
};

export const renderFindings = (
  findings: Finding[],
  suppressed: Finding[] = [],
  explain: boolean = false,
): string => {
  const suppressedNote =
    suppressed.length > 0 ? styleText('dim', ` (${suppressed.length} suppressed)`) : '';

  if (findings.length === 0) {
    return styleText('green', '✓ No deep-link issues found.') + suppressedNote;
  }

  const body = findings.map((finding) => renderFinding(finding, explain));

  const errors = findings.filter((finding) => finding.severity === 'error').length;
  const warnings = findings.filter((finding) => finding.severity === 'warn').length;
  const summary =
    styleText(
      'bold',
      `${findings.length} ${plural(findings.length, 'issue')} ` +
        `(${errors} ${plural(errors, 'error')}, ${warnings} ${plural(warnings, 'warning')})`,
    ) + suppressedNote;

  return [body.join(explain ? '\n\n' : '\n'), '', summary].join('\n');
};
