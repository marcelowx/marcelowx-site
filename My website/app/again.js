/* fetch, trying again when the server is too busy (503): the model maps are a lot of work for a free plan */
export async function again(url, options = {}, tries = 4) {
  for (let k = 1; ; k++) {
    const r = await fetch(url, options);
    if (r.status !== 503 || k >= tries) return r;
    await new Promise((yes) => setTimeout(yes, 500 * k + Math.random() * 500));
  }
}
