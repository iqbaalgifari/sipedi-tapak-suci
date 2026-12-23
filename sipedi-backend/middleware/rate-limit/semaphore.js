// Pembatas proses paralel (semaphore) tanpa dependensi tambahan.
// Server hanya 2 core / 4 GB RAM, jadi hash Argon2 yang berjalan bersamaan harus dibatasi.
//
//   const hash = await argonLimit(() => argon2.hash(password));

export function createLimiter(concurrency = 2) {
  let active = 0;
  const waiting = [];

  const release = () => {
    active -= 1;
    const next = waiting.shift();
    if (next) next();
  };

  const run = (task, resolve, reject) => {
    active += 1;
    Promise.resolve().then(task).then(resolve, reject).finally(release);
  };

  return (task) =>
    new Promise((resolve, reject) => {
      if (active < concurrency) run(task, resolve, reject);
      else waiting.push(() => run(task, resolve, reject));
    });
}

export const argonLimit = createLimiter(Number(process.env.ARGON_CONCURRENCY) || 2);
