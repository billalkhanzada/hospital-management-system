// Lists the app's own texts that hold a word a clinic can rename, so typed names never change. Run it after adding such a text.
import { globSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const WORDS = /\b(patient|doctor|visit|location)s?\b/i;
const TARGET = "src/i18n/app-texts.ts";
const texts = new Set();
const decode = (text) => text.replaceAll("&apos;", "'").replaceAll("&quot;", '"').replaceAll("&amp;", "&").replace(/\s+/g, " ").trim();
const add = (text) => { if (WORDS.test(text) && /^[A-Z]/.test(text) || / /.test(text) && WORDS.test(text) && !/[/{}[\]]/.test(text)) texts.add(text); };

// Collects every text written directly in the code.
const visit = (node) => {
  if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
  if (ts.isJsxText(node)) add(decode(node.text));
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node.text.trim());
  ts.forEachChild(node, visit);
};
for (const file of globSync("src/**/*.{ts,tsx}").filter((name) => !name.includes("i18n"))) visit(ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true));
const list = [...texts].sort().map((text) => `  ${JSON.stringify(text)},`).join("\n");
const content = `// Made by "npm run texts". Do not edit by hand.\nexport const APP_TEXTS = new Set<string>([\n${list}\n]);\n`;
if (process.argv[2] === "check") {
  if (readFileSync(TARGET, "utf8").replaceAll("\r\n", "\n") !== content) { console.error('App texts changed. Run "npm run texts" in frontend.'); process.exitCode = 1; }
} else { writeFileSync(TARGET, content); console.log(`${texts.size} texts written.`); }
