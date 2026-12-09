// Находит русские тексты в коде, оборачивает их в t() (--wrap) и обновляет словарь kk.json.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));
const clientSrc = join(root, 'client/src');
export const DICTIONARY = join(clientSrc, 'i18n/kk.json');
export const DICTIONARY_EN = join(clientSrc, 'i18n/en.json');

const CYRILLIC = /[А-Яа-яЁё]/;

const files = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return ['generated', 'i18n'].includes(entry.name) ? [] : files(path);
    }
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });

const parse = (path) =>
  ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);

const isTranslated = (node) =>
  ts.isCallExpression(node.parent) &&
  node.parent.expression.getText() === 't' &&
  node.parent.arguments[0] === node;

/** Текст JSX так, как его показывает React: переносы строк и отступы схлопываются. */
const jsxText = (raw) => {
  const lines = raw.split(/\r?\n/);
  return lines
    .map((line, i) => {
      let text = line.replace(/\t/g, ' ');
      if (i > 0) text = text.replace(/^ +/, '');
      if (i < lines.length - 1) text = text.replace(/ +$/, '');
      return text;
    })
    .filter(Boolean)
    .join(' ');
};

const quote = (text) =>
  `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

/** Русские тексты файла, ещё не обёрнутые в t(), с заменой для каждого. */
export const findUntranslated = (source) => {
  const found = [];
  const add = (node, replacement, start = node.getStart()) =>
    found.push({ start, end: node.getEnd(), replacement, text: node.getText() });

  const call = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return `t(${quote(node.text)})`;
    }
    let key = node.head.text;
    const args = node.templateSpans.map((span, i) => {
      key += `{${i}}${span.literal.text}`;
      return rewrite(span.expression);
    });
    return `t(${[quote(key), ...args].join(', ')})`;
  };

  // Выражения внутри ${...} тоже могут содержать русские тексты.
  const rewrite = (expression) => {
    const inner = [];
    const walk = (node) => {
      if (isTextNode(node) && !isTranslated(node)) inner.push(node);
      else ts.forEachChild(node, walk);
    };
    walk(expression);
    let text = expression.getText();
    for (const node of inner.reverse()) {
      const from = node.getStart() - expression.getStart();
      text = text.slice(0, from) + call(node) + text.slice(node.getEnd() - expression.getStart());
    }
    return text;
  };

  const isTextNode = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return CYRILLIC.test(node.text);
    }
    return (
      ts.isTemplateExpression(node) &&
      [node.head, ...node.templateSpans.map((s) => s.literal)].some((p) => CYRILLIC.test(p.text))
    );
  };

  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isLiteralTypeNode(node)) return;
    if (ts.isJsxText(node)) {
      const text = jsxText(node.text);
      if (CYRILLIC.test(text)) {
        const before = text.startsWith(' ') ? "{' '}" : '';
        const after = text.endsWith(' ') ? "{' '}" : '';
        add(node, `${before}{t(${quote(text.trim())})}${after}`, node.getFullStart());
      }
      return;
    }
    if (isTextNode(node)) {
      if (isTranslated(node)) return;
      const replacement = call(node);
      add(node, ts.isJsxAttribute(node.parent) ? `{${replacement}}` : replacement);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

/** Ключи словаря: тексты t() интерфейса и постоянные сообщения сервера. */
export const collectKeys = () => {
  const keys = new Set();
  for (const path of files(clientSrc)) {
    const walk = (node) => {
      if (ts.isCallExpression(node) && node.expression.getText() === 't') {
        const [first] = node.arguments;
        if (first && ts.isStringLiteral(first) && CYRILLIC.test(first.text)) keys.add(first.text);
      }
      ts.forEachChild(node, walk);
    };
    walk(parse(path));
  }
  // PDF и консольные команды — отдельные документы, их тексты в словарь интерфейса не входят.
  const server = files(join(root, 'server/src')).filter((p) => !/pdf\.ts$|[\\/]cli[\\/]/.test(p));
  for (const path of server) {
    const walk = (node) => {
      if (ts.isStringLiteral(node) && CYRILLIC.test(node.text)) keys.add(node.text);
      ts.forEachChild(node, walk);
    };
    walk(parse(path));
  }
  return [...keys].sort((a, b) => a.localeCompare(b, 'ru'));
};

export const untranslatedFiles = () =>
  files(clientSrc)
    .map((path) => ({ file: relative(root, path), found: findUntranslated(parse(path)) }))
    .filter((entry) => entry.found.length > 0);

const wrap = () => {
  for (const path of files(clientSrc)) {
    const source = parse(path);
    const found = findUntranslated(source);
    if (found.length === 0) continue;
    let text = source.text;
    for (const edit of found.reverse()) {
      text = text.slice(0, edit.start) + edit.replacement + text.slice(edit.end);
    }
    if (!/import \{[^}]*\bt\b[^}]*\} from '[^']*i18n'/.test(text)) {
      const specifier = relative(dirname(path), join(clientSrc, 'i18n')).replace(/\\/g, '/');
      text = `import { t } from '${specifier.startsWith('.') ? specifier : `./${specifier}`}';\n${text}`;
    }
    writeFileSync(path, text);
  }
};

const sync = () => {
  const keys = collectKeys();
  for (const [name, path] of [
    ['kk', DICTIONARY],
    ['en', DICTIONARY_EN],
  ]) {
    const current = JSON.parse(readFileSync(path, 'utf8'));
    const next = Object.fromEntries(keys.map((key) => [key, current[key] ?? '']));
    writeFileSync(
      path,
      `${JSON.stringify(next, null, 2)}
`,
    );
    const done = Object.values(next).filter(Boolean).length;
    console.log(`${name}: строк ${Object.keys(next).length}, переведено ${done}`);
  }
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--wrap')) wrap();
  sync();
}
