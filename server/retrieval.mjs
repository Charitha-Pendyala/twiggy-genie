// Character n-gram TF-IDF search over name tokens only. The index is built from
// the supplied catalog, not the evaluation prompts. A fuzzy hit can suggest a
// clarification, but it can never add, authorize, or initiate checkout.
function grams(word) {
  const out = new Map();
  const padded = "^" + word + "$";
  for (let i = 0; i < padded.length - 2; i++) {
    const key = padded.slice(i, i + 3);
    out.set(key, (out.get(key) || 0) + 1);
  }
  return out;
}
export function fitNames(names) {
  const words = [...new Set(names.flatMap((n) => n.match(/[a-z]{4,}/g) || []))];
  const df = new Map();
  const corpus = words.map(grams);
  for (const vector of corpus)
    for (const g of vector.keys()) df.set(g, 1 + (df.get(g) || 0));
  function vectorize(raw) {
    const weighted = new Map();
    for (const [g, n] of raw) {
      const weight =
        (1 + Math.log(n)) *
        (1 + Math.log((words.length + 1) / (1 + (df.get(g) || 0))));
      weighted.set(g, weight);
    }
    const length = Math.hypot(...weighted.values()) || 1;
    for (const [g, w] of weighted) weighted.set(g, w / length);
    return weighted;
  }
  const index = corpus.map(vectorize);
  return (input) => {
    let score = 0,
      match = "";
    for (const term of input.match(/[a-z]{4,}/g) || []) {
      if (words.includes(term)) continue;
      const q = vectorize(grams(term));
      for (const [j, vector] of index.entries()) {
        let cosine = 0;
        for (const [g, w] of q) cosine += w * (vector.get(g) || 0);
        if (cosine > score) {
          score = cosine;
          match = words[j];
        }
      }
    }
    return score >= 0.46 ? match : null;
  };
}
