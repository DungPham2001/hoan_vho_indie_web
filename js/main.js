const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

/* ---------- Âm thanh dùng chung ---------- */
let audio;
function tone(freq, length = 0.35, volume = 0.12, type = 'triangle') {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio ||= new Context();
  if (audio.state === 'suspended') audio.resume();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(now);
  osc.stop(now + length);
}

/* ---------- Tô sáng mục menu đang xem ---------- */
const links = $$('.nav a');
const spy = new IntersectionObserver((entries) => {
  entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => {
    links.forEach((link) => link.classList.toggle('is-active', link.hash === `#${target.id}`));
  });
}, { rootMargin: '-45% 0px -50%' });
$$('main section[id]').forEach((section) => spy.observe(section));

// localStorage có thể bị chặn (chế độ riêng tư) hoặc chứa dữ liệu hỏng
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};
let playTrack = () => {};
let stopMusic = () => {};

/* ---------- Máy đĩa ---------- */
const turntable = $('#turntable');
if (turntable) {
  // Mỗi bài là một vòng nốt (Hz), 0 là nghỉ
  const TRACKS = [
    { name: 'Sáng sớm', tempo: 380, color: '#e8622c', notes: [523, 659, 784, 659, 880, 784, 659, 0, 587, 698, 880, 698, 784, 659, 523, 0] },
    { name: 'Chiều mưa', tempo: 460, color: '#a9cbc6', notes: [440, 0, 523, 494, 440, 0, 330, 0, 349, 0, 440, 392, 330, 0, 294, 0] },
    { name: 'Đạp xe', tempo: 240, color: '#e9b43c', notes: [392, 494, 587, 494, 392, 587, 659, 587, 440, 523, 659, 523, 587, 494, 392, 0] },
    { name: 'Đêm muộn', tempo: 560, color: '#f3ecdd', notes: [262, 392, 330, 0, 220, 330, 262, 0, 175, 262, 220, 0, 196, 294, 247, 0] },
  ];
  const playButton = $('#play');
  let current = 0;
  let step = 0;
  let timer;

  function stop() {
    clearInterval(timer);
    timer = null;
    turntable.classList.remove('is-playing');
    playButton.textContent = '▶ Đặt kim';
  }

  function tick() {
    const { notes } = TRACKS[current];
    const note = notes[step % notes.length];
    if (note) tone(note, 0.8, 0.1);
    if (step % 4 === 0) tone((notes[step % notes.length] || notes[0]) / 4, 1.2, 0.09, 'sine');
    step++;
  }

  function play() {
    stop();
    step = 0;
    tick();
    timer = setInterval(tick, TRACKS[current].tempo);
    turntable.classList.add('is-playing');
    playButton.textContent = '❚❚ Nhấc kim';
  }

  playButton.addEventListener('click', () => (timer ? stop() : play()));
  playTrack = (index) => {
    current = index;
    $('#now').textContent = TRACKS[current].name;
    $('.vinyl__label').style.setProperty('--c', TRACKS[current].color);
    $$('.tracks button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.track) === index)));
    play();
  };
  stopMusic = stop;
  $$('.tracks button').forEach((button) => button.addEventListener('click', () => playTrack(Number(button.dataset.track))));
  document.addEventListener('visibilitychange', () => document.hidden && stop());
  // Nhạc dừng khi người chơi chuyển sang trò chơi để không lẫn tiếng
  $('#start').addEventListener('click', stop);
}

/* ---------- Hẹn giờ nghỉ ---------- */
const countdown = $('#countdown');
if (countdown) {
  const buttons = $$('.timer button');
  const title = document.title;
  let end = 0;
  let ticking;

  function clear(label) {
    clearInterval(ticking);
    end = 0;
    document.title = title;
    countdown.textContent = label;
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }

  // Tính theo giờ thực để không lệch khi tab bị trình duyệt làm chậm
  function update() {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if (!left) {
      clear('Hết giờ');
      stopMusic();
      [784, 659, 523].forEach((freq, i) => setTimeout(() => tone(freq, 0.9, 0.2), i * 350));
      $('#timer-note').textContent = 'Hết giờ nghỉ rồi. Vươn vai một cái và quay lại nhé!';
      document.title = '⏰ Hết giờ nghỉ';
      return;
    }
    const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    countdown.textContent = `Còn ${time}`;
    document.title = `${time} · HoanVho Indie`;
  }

  // Bấm lại nút đang chọn để hủy
  buttons.forEach((button) => button.addEventListener('click', () => {
    const cancel = button.getAttribute('aria-pressed') === 'true';
    clear('Chưa đặt');
    $('#timer-note').textContent = '';
    if (cancel) return;
    button.setAttribute('aria-pressed', 'true');
    tone(523, 0.15, 0.05); // mở âm thanh ngay khi bấm để chuông cuối giờ kêu được
    end = Date.now() + Number(button.dataset.minutes) * 60000;
    $('#timer-note').textContent = 'Hãy giữ tab này mở. Bấm lại nút đã chọn để hủy.';
    update();
    ticking = setInterval(update, 1000);
  }));
}

/* ---------- Sổ tay giải trí ---------- */
let addToNotebook = () => false;
const list = $('#list');
if (list) {
  const KEY = 'hvi-notebook';
  const saved = store.get(KEY, []);
  let items = Array.isArray(saved) ? saved.filter((item) => item && typeof item.text === 'string') : [];
  let filter = 'all';

  const save = () => store.set(KEY, items);

  function row(item) {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const box = document.createElement('input');
    const type = document.createElement('small');
    const text = document.createElement('span');
    const remove = document.createElement('button');
    box.type = 'checkbox';
    box.checked = Boolean(item.done);
    type.textContent = item.type;
    text.textContent = item.text; // textContent để chữ người dùng không bị hiểu là HTML
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Xóa: ${item.text}`);
    box.addEventListener('change', () => {
      item.done = box.checked;
      save();
      render();
    });
    remove.addEventListener('click', () => {
      items = items.filter((other) => other !== item);
      $('#drawn').textContent = '';
      save();
      render();
    });
    label.append(box, type, text);
    li.append(label, remove);
    return li;
  }

  function render() {
    const shown = items.filter((item) => filter === 'all' || Boolean(item.done) === (filter === 'done'));
    list.replaceChildren(...shown.map(row));
    const done = items.filter((item) => item.done).length;
    let summary = `Đã xong ${done}/${items.length} mục.`;
    if (!items.length) summary = 'Sổ còn trống. Thêm điều đầu tiên bạn muốn thử nhé.';
    else if (!shown.length) summary += ' Không có mục nào trong bộ lọc này.';
    $('#summary').textContent = summary;
  }

  function showAll() {
    filter = 'all';
    $$('.filters button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === 'all')));
  }

  // Trả về false nếu mục đã có sẵn trong sổ
  addToNotebook = (text, type) => {
    if (items.some((item) => !item.done && item.text === text)) return false;
    items.unshift({ text, type, done: false });
    save();
    showAll();
    render();
    return true;
  };

  $('#add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const { text, type } = e.target.elements;
    const value = text.value.trim();
    if (!value) return;
    addToNotebook(value, type.value);
    text.value = '';
  });
  $$('.filters button').forEach((button) => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    $$('.filters button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    render();
  }));
  $('#draw').addEventListener('click', () => {
    const todo = items.filter((item) => !item.done);
    const pick = todo[Math.floor(Math.random() * todo.length)];
    $('#drawn').textContent = pick ? `Hôm nay thử cái này: ${pick.text}` : 'Chưa có mục nào để bốc. Thêm vài điều vào sổ nhé.';
  });
  render();
}

/* ---------- Gợi ý theo tâm trạng ---------- */
const moodForm = $('#mood-form');
if (moodForm) {
  // Mỗi tâm trạng: bản nhạc hợp + gợi ý cho 5 / 15 / 45 phút, dạng [loại, nội dung]
  const MOODS = {
    tired: { track: 3, ideas: [
      [['Khác', 'Nhắm mắt, nghe một bản nhẹ và thở chậm'], ['Khác', 'Rời màn hình, uống một cốc nước và nhìn ra xa']],
      [['Nhạc', 'Nằm nghe ba bài quen thuộc, không làm gì khác'], ['Khác', 'Đi bộ chậm một vòng quanh nhà']],
      [['Phim', 'Xem một tập phim nhẹ nhàng đã từng xem'], ['Khác', 'Tắm nước ấm rồi nghe nhạc êm']],
    ] },
    bored: { track: 2, ideas: [
      [['Game', 'Chơi trò Nhớ giai điệu và cố phá kỷ lục'], ['Nhạc', 'Nghe một bài thuộc thể loại bạn chưa từng thử']],
      [['Game', 'Rủ người bên cạnh đánh cờ caro trên giấy'], ['Khác', 'Chụp năm tấm ảnh về những thứ màu cam quanh bạn']],
      [['Phim', 'Chọn một phim ngắn và xem mà không đọc trước nội dung'], ['Khác', 'Thử nấu một món bạn chưa làm bao giờ']],
    ] },
    stressed: { track: 1, ideas: [
      [['Khác', 'Hít vào 4 nhịp, thở ra 6 nhịp, lặp lại vài lần'], ['Khác', 'Viết ra giấy điều đang làm bạn lo, rồi gấp lại']],
      [['Khác', 'Ra ngoài đi bộ, để điện thoại trong túi'], ['Khác', 'Dọn gọn một góc bàn trong lúc nghe nhạc']],
      [['Khác', 'Gọi cho một người bạn tin tưởng để trò chuyện'], ['Khác', 'Vẽ hoặc tô màu tự do, không cần đẹp']],
    ] },
    happy: { track: 0, ideas: [
      [['Nhạc', 'Bật bài bạn thích nhất và hát theo thật to'], ['Khác', 'Nhắn cho một người bạn một lời cảm ơn']],
      [['Nhạc', 'Làm một playlist cho tâm trạng hôm nay'], ['Khác', 'Ghi lại ba điều khiến bạn vui trong tuần']],
      [['Game', 'Tổ chức một buổi chơi game nhỏ với bạn bè'], ['Phim', 'Xem một phim hài cùng cả nhà']],
    ] },
  };
  let suggestion;
  let track = 0;
  let lastKey = '';
  let index = 0;

  moodForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(moodForm);
    const mood = MOODS[data.get('mood')];
    const options = mood.ideas[Number(data.get('time'))];
    const key = `${data.get('mood')}-${data.get('time')}`;
    // Bấm lại cùng lựa chọn thì đổi sang gợi ý kế tiếp
    index = key === lastKey ? (index + 1) % options.length : 0;
    lastKey = key;
    suggestion = options[index];
    track = mood.track;
    $('#result-kind').textContent = `Thử việc này · ${suggestion[0]}`;
    $('#result-text').textContent = suggestion[1];
    $('#result-actions').hidden = false;
    $('#result-save').textContent = 'Lưu vào sổ tay';
  });
  $('#result-play').addEventListener('click', () => {
    playTrack(track);
    $('#nghe').scrollIntoView();
  });
  $('#result-save').addEventListener('click', (e) => {
    const added = addToNotebook(suggestion[1], suggestion[0]);
    e.target.textContent = added ? 'Đã lưu ✓' : 'Đã có trong sổ';
  });
}

/* ---------- Trò nhớ giai điệu ---------- */
const startButton = $('#start');
if (startButton) {
  const FREQS = [262, 330, 392, 523];
  const pads = $$('.pads button');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let best = Number(store.get('hvi-best', 0)) || 0;
  let sequence = [];
  let position = 0;
  let listening = false;
  $('#best').textContent = best;

  const status = (message) => { $('#status').textContent = message; };

  function light(index) {
    tone(FREQS[index]);
    pads[index].classList.add('is-lit');
    setTimeout(() => pads[index].classList.remove('is-lit'), 260);
  }

  async function nextRound() {
    listening = false;
    position = 0;
    sequence.push(Math.floor(Math.random() * 4));
    $('#round').textContent = sequence.length;
    status('Nghe kỹ nhé…');
    await wait(700);
    for (const index of sequence) {
      light(index);
      await wait(520);
    }
    listening = true;
    status('Đến lượt bạn.');
  }

  function press(index) {
    if (!listening) return;
    light(index);
    if (index !== sequence[position]) {
      listening = false;
      startButton.disabled = false;
      startButton.textContent = 'Chơi lại';
      status(`Lạc nhịp rồi! Bạn nhớ được ${sequence.length - 1} nốt.`);
      return;
    }
    if (++position < sequence.length) return;
    if (sequence.length > best) {
      best = sequence.length;
      store.set('hvi-best', best);
      $('#best').textContent = best;
    }
    nextRound();
  }

  startButton.addEventListener('click', () => {
    sequence = [];
    startButton.disabled = true;
    nextRound();
  });
  pads.forEach((pad) => pad.addEventListener('click', () => press(Number(pad.dataset.pad))));
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.target.closest('input, textarea')) return;
    if (['1', '2', '3', '4'].includes(e.key)) press(Number(e.key) - 1);
  });
}

/* ---------- Sao chép email ---------- */
$$('button[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = 'Đã chép ✓';
    } catch {
      button.textContent = 'Không chép được';
    }
    setTimeout(() => { button.textContent = 'Sao chép'; }, 2000);
  });
});

/* ---------- Form liên hệ: mở ứng dụng email ---------- */
$('#contact-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const subject = encodeURIComponent(data.get('subject'));
  const body = encodeURIComponent(`${data.get('message')}\n\n${data.get('name')}`);
  location.href = `mailto:${e.target.dataset.mail}?subject=${subject}&body=${body}`;
});

$('#year').textContent = new Date().getFullYear();
