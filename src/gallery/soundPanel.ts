import { createDesk, LOOPS, SCENES, SHOTS, type Knob } from './desk';

const percent = (v: number) => `${Math.round(100 * v)}%`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}
function button(text: string, act: () => void) {
  const el = make('button', 'chip', text);
  el.onclick = act;
  return el;
}

/** Every sound of the game on a card of its own. */
export function createSoundPanel(root: HTMLElement) {
  const desk = createDesk(),
    refresh: (() => void)[] = [];
  /** Shows the state of all cards again. */
  const update = () => refresh.forEach((f) => f());

  function slider(knob: Knob, changed: (value: number) => void) {
    const { name, min = 0, max = 1, show = percent } = knob;
    const row = make('label', 'knob'),
      input = make('input'),
      value = make('output');
    Object.assign(input, { type: 'range', min: String(min), max: String(max), step: '0.01' });
    if (max === 2 && show !== percent) input.step = '1';
    const read = () => {
      input.value = String(knob.value);
      value.textContent = show(knob.value);
    };
    input.oninput = () => {
      knob.value = input.valueAsNumber;
      value.textContent = show(knob.value);
      changed(knob.value);
    };
    refresh.push(read);
    row.append(make('span', '', name), input, value);
    return row;
  }
  function card(title: string, note: string) {
    const el = make('section', 'card'),
      head = make('header');
    head.append(make('h3', '', title));
    el.append(head, make('p', '', note));
    return { el, head };
  }
  /** How loud a part is against the game. Parts on two cards share one slider value. */
  const loudness = (part: keyof typeof desk.levels) =>
    slider(
      {
        name: 'To nhỏ',
        max: 2,
        show: percent,
        get value() {
          return desk.levels[part];
        },
        set value(v) {
          desk.setLevel(part, v);
        },
      },
      update,
    );

  const scenes = make('div', 'chips');
  for (const scene of SCENES)
    scenes.append(
      button(scene.name, () => {
        desk.playScene(scene);
        update();
      }),
    );
  const stop = button('Dừng tất cả', () => {
    desk.stopAll();
    update();
  });
  stop.classList.add('strong');
  scenes.append(stop);
  root.append(make('h2', '', 'Nghe trọn cảnh'), make('p', 'lead', 'Bật các tiếng ở mức giống trong game.'), scenes);

  root.append(
    make('h2', '', 'Tiếng kéo dài'),
    make('p', 'lead', 'Bật nhiều tiếng cùng lúc được. 100% là mức trong game.'),
  );
  const loops = make('div', 'cards');
  for (const loop of LOOPS) {
    const { el, head } = card(loop.title, loop.note);
    const toggle = button('Phát', () => {
      if (desk.isOn(loop)) desk.stop(loop);
      else desk.start(loop);
      update();
    });
    refresh.push(() => {
      const on = desk.isOn(loop);
      toggle.textContent = on ? 'Dừng' : 'Phát';
      toggle.ariaPressed = String(on);
      el.classList.toggle('on', on);
    });
    if (loop.again)
      head.append(
        button(loop.again, () => {
          desk.start(loop);
          update();
        }),
      );
    head.append(toggle);
    // A new time of day needs a new piece of music.
    for (const knob of loop.knobs)
      el.append(slider(knob, () => loop.part === 'music' && desk.isOn(loop) && desk.start(loop)));
    el.append(loudness(loop.part));
    loops.append(el);
  }
  root.append(loops, make('h2', '', 'Tiếng ngắn'), make('p', 'lead', 'Bấm là kêu một lần.'));

  const shots = make('div', 'cards');
  for (const shot of SHOTS) {
    const { el } = card(shot.title, shot.note),
      chips = make('div', 'chips');
    for (const [name, play] of shot.buttons) chips.append(button(name, () => desk.shoot(shot, play)));
    el.append(chips);
    if (shot.part) el.append(loudness(shot.part));
    shots.append(el);
  }
  root.append(shots);

  const copy = button('Chép mức to nhỏ', async () => {
    const names = {
      music: 'nhạc',
      sea: 'sóng',
      wind: 'gió',
      rain: 'mưa',
      thunder: 'sấm',
      gulls: 'hải âu',
      train: 'tàu',
      bells: 'chuông',
      quay: 'bến đêm',
    };
    const text = Object.entries(names)
      .map(([part, name]) => `${name} ${percent(desk.levels[part as keyof typeof names])}`)
      .join(', ');
    try {
      await navigator.clipboard.writeText(text);
      said.textContent = `Đã chép: ${text}`;
    } catch {
      said.textContent = text;
    }
  });
  const said = make('p', 'lead', 'Chỉnh vừa tai rồi chép lại, gửi cho người làm để đưa vào game.');
  said.setAttribute('role', 'status');
  root.append(make('h2', '', 'Gửi góp ý'), said, copy);

  update();
  // The train moves its own slider.
  setInterval(() => LOOPS.some((l) => l.part === 'train' && desk.isOn(l)) && update(), 500);
  return { stopAll: () => (desk.stopAll(), update()) };
}
