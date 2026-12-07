import { photos, tracks } from '../data/site';

const player = document.querySelector<HTMLElement>('[data-player]');
if (player) {
  const audio = player.querySelector('audio')!;
  const playButton = player.querySelector<HTMLButtonElement>('[data-play]')!;
  const title = player.querySelector('[data-title]')!;
  const credit = player.querySelector('[data-credit]')!;
  const seek = player.querySelector<HTMLInputElement>('[data-seek]')!;
  const time = player.querySelector('[data-time]')!;
  const lyrics = player.querySelector('[data-lyrics]')!;
  const buttons = [...player.querySelectorAll<HTMLButtonElement>('[data-track]')];
  const repeatButton = player.querySelector<HTMLButtonElement>('[data-repeat]');
  const volume = player.querySelector<HTMLInputElement>('[data-volume]');
  let index = 0;
  let seeking = false;
  let dragging = false;
  let armSeek = false;
  let ratio = 0;
  let repeat = false;

  const fmt = (seconds: number) => {
    if (!Number.isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderLyrics = () => {
    const track = tracks[index];
    lyrics.innerHTML = `<div class="lyrics-inner"><h3>${track.title}</h3>${track.lyrics
      .map((stanza) => `<p>${stanza}</p>`)
      .join('')}</div>`;
  };

  const showTrack = (next: number) => {
    const track = tracks[(next + tracks.length) % tracks.length];
    const same = audio.currentSrc.endsWith(track.src);
    index = (next + tracks.length) % tracks.length;
    title.textContent = track.title;
    credit.textContent = track.credit;
    buttons.forEach((button, i) => button.classList.toggle('active', i === index));
    if (!same) {
      ratio = 0;
      seek.value = '0';
      seeking = false;
      armSeek = false;
      audio.src = track.src;
    }
    renderLyrics();
    playButton.setAttribute('aria-label', `נגן ${track.title}`);
  };

  const paint = () => {
    seek.value = String(Math.round(ratio * 1000));
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      time.textContent = fmt(ratio * audio.duration);
    }
  };

  const commit = () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      armSeek = ratio > 0;
      seeking = false;
      return;
    }
    const target = ratio * audio.duration;
    armSeek = false;
    if (Math.abs(audio.currentTime - target) < 0.05) {
      seeking = false;
      return;
    }
    seeking = true;
    audio.currentTime = target;
  };

  const play = async () => {
    showTrack(index);
    if (armSeek || ratio > 0) commit();
    await audio.play();
  };

  showTrack(0);

  playButton.addEventListener('click', () => {
    if (audio.paused) play();
    else audio.pause();
  });

  player.querySelector('[data-prev]')?.addEventListener('click', () => {
    showTrack(index - 1);
    play();
  });

  player.querySelector('[data-next]')?.addEventListener('click', () => {
    showTrack(index + 1);
    play();
  });

  repeatButton?.addEventListener('click', () => {
    repeat = !repeat;
    repeatButton.setAttribute('aria-pressed', String(repeat));
  });

  volume?.addEventListener('input', () => {
    audio.volume = Number(volume.value);
  });

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const next = Number(button.dataset.track);
      if (next === index && !audio.paused) audio.pause();
      else {
        showTrack(next);
        play();
      }
    });
  });

  const setLyricsOpen = (open: boolean) => {
    lyrics.classList.toggle('is-open', open);
    lyrics.setAttribute('aria-hidden', open ? 'false' : 'true');
  };

  audio.addEventListener('play', () => {
    setLyricsOpen(true);
    playButton.setAttribute('aria-label', `השהה ${tracks[index].title}`);
    playButton.dataset.state = 'playing';
  });

  audio.addEventListener('pause', () => {
    setLyricsOpen(false);
    playButton.setAttribute('aria-label', `נגן ${tracks[index].title}`);
    playButton.dataset.state = 'paused';
  });

  audio.addEventListener('ended', () => {
    if (index < tracks.length - 1 || repeat) {
      showTrack(index + 1);
      play();
    }
  });

  const fromPointer = (event: PointerEvent) => {
    const box = seek.getBoundingClientRect();
    if (box.width <= 0) return ratio;
    return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
  };

  audio.addEventListener('loadedmetadata', () => {
    if (armSeek) commit();
  });

  audio.addEventListener('seeked', () => {
    seeking = false;
    dragging = false;
    time.textContent = fmt(audio.currentTime);
  });

  audio.addEventListener('timeupdate', () => {
    if (seeking || armSeek) return;
    time.textContent = fmt(audio.currentTime);
    if (audio.duration) {
      ratio = audio.currentTime / audio.duration;
      seek.value = String(Math.round(ratio * 1000));
    }
  });

  seek.addEventListener('pointerdown', (event) => {
    dragging = true;
    seeking = true;
    seek.setPointerCapture(event.pointerId);
    ratio = fromPointer(event);
    paint();
  });

  seek.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    ratio = fromPointer(event);
    paint();
  });

  seek.addEventListener('pointerup', () => {
    if (!dragging) return;
    paint();
    commit();
    window.setTimeout(() => {
      dragging = false;
    }, 0);
  });

  seek.addEventListener('pointercancel', () => {
    dragging = false;
    seeking = false;
  });

  seek.addEventListener('input', () => {
    if (dragging) {
      seek.value = String(Math.round(ratio * 1000));
      return;
    }
    ratio = Number(seek.value) / 1000;
    commit();
  });

  seek.addEventListener('change', () => {
    if (dragging) {
      seek.value = String(Math.round(ratio * 1000));
      return;
    }
    commit();
  });
}

const carousel = document.querySelector<HTMLElement>('[data-carousel]');
if (carousel) {
  const reel = carousel.querySelector<HTMLElement>('[data-reel]')!;
  let index = 0;
  const show = (next: number) => {
    index = (next + photos.length) % photos.length;
    reel.style.transform = `translateX(-${index * 100}%)`;
  };
  carousel.querySelector('[data-prev]')?.addEventListener('click', () => show(index - 1));
  carousel.querySelector('[data-next]')?.addEventListener('click', () => show(index + 1));
  window.setInterval(() => show(index + 1), 6000);
}
