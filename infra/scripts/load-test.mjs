#!/usr/bin/env node
/**
 * Small dependency-free load probe. It is not a benchmark: it answers
 * "does throughput collapse / do errors appear under N concurrent readers?"
 *
 * Usage: node infra/scripts/load-test.mjs http://localhost:4000 20 10
 */
const base = process.argv[2] ?? "http://localhost:4000";
const concurrency = Number(process.argv[3] ?? 20);
const seconds = Number(process.argv[4] ?? 10);
const paths = [
  "/healthz",
  "/api/v1/forum/categories?locale=tr",
  "/api/v1/sozluk/topics?list=gundem",
];
const latencies = [];
let errors = 0;
let requests = 0;
const deadline = Date.now() + seconds * 1000;

async function worker() {
  while (Date.now() < deadline) {
    const path = paths[requests % paths.length];
    const started = performance.now();
    try {
      const response = await fetch(base + path);
      await response.arrayBuffer();
      latencies.push(performance.now() - started);
      if (!response.ok) errors += 1;
    } catch {
      errors += 1;
    }
    requests += 1;
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
latencies.sort((a, b) => a - b);
const p = (value) =>
  latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * value))] ?? 0;
console.log(
  JSON.stringify(
    {
      base,
      concurrency,
      seconds,
      requests,
      errors,
      rps: Math.round((requests / seconds) * 10) / 10,
      p50Ms: Math.round(p(0.5)),
      p95Ms: Math.round(p(0.95)),
      p99Ms: Math.round(p(0.99)),
    },
    null,
    2,
  ),
);
