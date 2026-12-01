// saves that happen in the background (like a summary you typed in a box)
let chain = Promise.resolve();
const flushers = new Set();

export function queueWrite(task) {
  chain = chain.then(task).catch((err) => console.error(err));
  return chain;
}

// something holding unsaved typing can register here to be saved on request
export function onFlush(fn) {
  flushers.add(fn);
}

// save anything pending and wait until it has reached the disk
export async function settleWrites() {
  flushers.forEach((fn) => fn());
  await chain;
}
