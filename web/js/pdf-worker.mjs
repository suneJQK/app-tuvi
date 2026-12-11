// Trình duyệt Android cũ có thể chưa có Promise.withResolvers.
if (typeof Promise.withResolvers !== 'function') {
  Promise.withResolvers = function () {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return {promise, resolve, reject};
  };
}
const { WorkerMessageHandler } = await import('./pdf.worker.min.mjs');
export { WorkerMessageHandler };
