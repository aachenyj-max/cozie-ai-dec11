v4View();

setInterval(() => {
  if (state.page !== 'device' || document.hidden) return;
  const age = root.querySelector('.d4-device [data-d4-last-pump]');
  if (!age) return;
  const markup = d4PumpAge(Number(age.dataset.d4LastPump));
  if (age.innerHTML !== markup) age.innerHTML = markup;
}, 1000);
