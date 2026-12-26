/**
 * Runs `task` right after the next frame is drawn. Reading or setting the
 * scroll position there costs nothing; in an effect it forces the browser to
 * lay the whole new page out twice. Returns a cancel function.
 */
export function afterPaint(task) {
  let timer = 0;
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(task);
  });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
  };
}
