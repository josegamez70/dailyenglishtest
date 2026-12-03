/** Run a state update without letting the browser move the page. */
export function holdScroll(update: () => void): void {
  const x = window.scrollX;
  const y = window.scrollY;
  update();
  const restore = () => {
    if (window.scrollX !== x || window.scrollY !== y) window.scrollTo(x, y);
  };
  restore();
  window.requestAnimationFrame(restore);
}
