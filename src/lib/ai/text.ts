/** Unit II: Bag-of-Words and TF-IDF text feature extraction. */
const STOPWORDS = new Set(
  "a an the and or but if then else of to in on at for with without by from as is are was were be been being i me my we our you your he she it they them their this that these those what which who whom how why when where do does did done can could will would shall should may might must have has had having not no yes so such very just really about into over under again more most other some any all each own same than too also want like enjoy love am".split(" "),
);

/** Lightweight plural stemming so "careers" matches "career". */
function stem(w: string): string {
  if (w.length < 4) return w;
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (/(ches|shes|xes|ses|zes)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);
}

export function bagOfWords(tokens: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

export interface TfidfModel {
  vocab: string[];
  index: Map<string, number>;
  idf: number[];
}

export function fitTfidf(docs: string[][]): TfidfModel {
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const t of new Set(doc)) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const vocab = [...df.keys()].sort();
  const index = new Map(vocab.map((t, i) => [t, i]));
  const n = docs.length;
  const idf = vocab.map((t) => Math.log((n + 1) / ((df.get(t) ?? 0) + 1)) + 1);
  return { vocab, index, idf };
}

export function tfidfVector(tokens: string[], model: TfidfModel): number[] {
  const v = new Array(model.vocab.length).fill(0);
  const bow = bagOfWords(tokens);
  for (const [t, c] of bow) {
    const i = model.index.get(t);
    if (i !== undefined) v[i] = (1 + Math.log(c)) * model.idf[i];
  }
  return normalize(v);
}

export function normalize(v: number[]): number[] {
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return n === 0 ? v : v.map((x) => x / n);
}

export function cosine(a: number[], b: number[]): number {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

export function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * (b[i] ?? 0);
  return s;
}
