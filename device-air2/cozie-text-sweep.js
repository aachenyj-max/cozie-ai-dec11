function observeCozieTextSweep(text, scrollRoot = null) {
  const range = document.createRange();
  range.selectNodeContents(text);
  const resize = new ResizeObserver(() => {
    const lines = new Set(Array.from(range.getClientRects(), rect => rect.top));
    text.style.setProperty('--note-lines', Math.max(1, lines.size));
  });
  const visibility = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    text.classList.toggle('is-sweeping', entry.intersectionRatio >= 0.5);
  }, {root:scrollRoot, threshold:0.5});
  resize.observe(text);
  visibility.observe(text);

  return () => {
    resize.disconnect();
    visibility.disconnect();
    text.classList.remove('is-sweeping');
  };
}
