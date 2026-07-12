const header = document.getElementById('siteHeader');
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

window.addEventListener('scroll', () => {
  header.classList.toggle('scrolled', window.scrollY > 20);
});

menuToggle.addEventListener('click', () => {
  mainNav.classList.toggle('open');
  menuToggle.classList.toggle('active');
});

document.querySelectorAll('.main-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('open');
    menuToggle.classList.remove('active');
  });
});

// Scroll-scrubbed video: maps scroll position within `sectionId` to video.currentTime
function initScrollScrub({ sectionId, videoId, progressBarId, hintId }) {
  const section = document.getElementById(sectionId);
  const video = document.getElementById(videoId);
  const progressBar = document.getElementById(progressBarId);
  const hintEl = hintId ? document.getElementById(hintId) : null;
  if (!section || !video) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.play().catch(() => {});
    return;
  }

  let duration = 0;
  let ticking = false;

  video.addEventListener('loadedmetadata', () => {
    duration = video.duration || 0;
  });

  function render() {
    ticking = false;
    const rect = section.getBoundingClientRect();
    const scrollableHeight = section.offsetHeight - window.innerHeight;
    const progress = scrollableHeight > 0
      ? Math.min(Math.max(-rect.top / scrollableHeight, 0), 1)
      : 0;

    if (duration > 0 && video.readyState >= 1 && !video.seeking) {
      const target = progress * duration;
      if (Math.abs(video.currentTime - target) > 0.1) {
        video.currentTime = target;
      }
    }

    if (hintEl) hintEl.style.opacity = progress < 0.03 ? 1 : 0;
    if (progressBar) progressBar.style.width = (progress * 100) + '%';
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(render);
      ticking = true;
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (!ticking) {
      requestAnimationFrame(render);
      ticking = true;
    }
  });

  render();
}

// Defers loading a video's data until its section is within `leadVh` viewport
// heights of the user, so later videos don't compete with the hero on first load.
function lazyLoadVideo(sectionId, videoId, leadVh) {
  const section = document.getElementById(sectionId);
  const video = document.getElementById(videoId);
  if (!section || !video) return;
  const src = video.getAttribute('data-src');
  if (!src) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        video.src = src;
        video.preload = 'auto';
        video.load();
        observer.disconnect();
      }
    });
  }, { rootMargin: `${leadVh}% 0px ${leadVh}% 0px`, threshold: 0 });

  observer.observe(section);
}

lazyLoadVideo('monte-verde', 'monteVerdeVideo', 150);
lazyLoadVideo('rio-grande-video', 'rioGrandeVideo', 250);

initScrollScrub({
  sectionId: 'top',
  videoId: 'heroVideo',
  progressBarId: 'heroProgressBar',
  hintId: 'heroHint',
});

initScrollScrub({
  sectionId: 'monte-verde',
  videoId: 'monteVerdeVideo',
  progressBarId: 'monteVerdeProgressBar',
});

initScrollScrub({
  sectionId: 'rio-grande-video',
  videoId: 'rioGrandeVideo',
  progressBarId: 'rioGrandeProgressBar',
});
