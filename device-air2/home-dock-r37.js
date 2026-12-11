/* Timer ticks must leave the pause/resume button mounted during a gesture. */
function h7RefreshDockClock() {
  if (state.page !== 'home' || state.modal) return false;
  const clock = document.querySelector('#demo .h7-home-dock .r37-dock-label em');
  if (!clock) return false;
  const elapsed = h7DockTime();
  if (clock.textContent !== elapsed) clock.textContent = elapsed;
  return true;
}
