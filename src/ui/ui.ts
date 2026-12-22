const icons: Record<string, string> = {
  birds: 'M2 7q5 -1 10 6 4 -7 10 -6 -5 2 -8 8l-2 2 -2 -2 Q7 9 2 7Z',
  birdPause: 'M8 5v14M16 5v14',
  birdResume: 'M6 4l13 8-13 8Z',
  birdNext: 'M9 6l6 6-6 6',
  birdBack: 'M15 6l-6 6 6 6',
  birdClose: 'M6 6l12 12M6 18 18 6',
  scatter: 'M2 14q4 0 7 5 2-5 7-5M9 7q4 0 7 4 2-4 6-4M2 4l4 4M3 10h3',
  explore: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.5 7.5l-2.8 6.2-6.2 2.8 2.8-6.2Z',
  undo: 'M9 5 3 11l6 6M3 11h11q7 0 7 8',
  redo: 'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
  night: 'M20 15A9 9 0 0 1 9 3a9.2 9.2 0 1 0 11 12Z',
  more: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  house: 'M2 11 12 3l10 8m-17-2v12h5v-7h4v7h5V9',
  road: 'M2 9 12 4l10 5-10 5ZM2 14l10 5 10-5M12 14v5',
  water: 'M2 7q2-3 5 0t5 0 5 0 5 0M2 12q2-3 5 0t5 0 5 0 5 0M2 17q2-3 5 0t5 0 5 0 5 0',
  erase: 'M3 14 14 3l7 7-10 10H9ZM7 10l7 7m-4 3h11',
};
export function setupUI(frame: () => void) {
  if (matchMedia('(pointer: coarse)').matches)
    document.getElementById('hint')!.textContent = 'Chạm để xây · Kéo để xoay · Chụm hai ngón để thu nhỏ';
  const el = (id: string) => document.getElementById(id)!;
  for (const [id, path] of Object.entries(icons)) {
    const button = el(id);
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  }
  function options(open: boolean) {
    el('options').hidden = !open;
    el('more').setAttribute('aria-expanded', String(open));
  }
  el('more').onclick = () => options(!!el('options').hidden);
  el('frame').onclick = frame;
  el('photo').onclick = el('exit').onclick = () => document.body.classList.toggle('photo');
  document.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('#more')) options(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      options(false);
      document.body.classList.remove('photo');
    }
    if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'h') {
      options(false);
      document.body.classList.toggle('photo');
    }
  });
}
