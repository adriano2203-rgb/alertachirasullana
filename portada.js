const intro = document.querySelector('.home-hero');
const title = intro.querySelector('.home-hero-heading');
const photo = intro.querySelector('.home-photo img');
const resources = document.querySelector('.home-resource-grid');
const resourcesTitle = document.querySelector('#home-resources-title');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const precisePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reduced = () => systemMotion.matches || document.documentElement.hasAttribute('data-reading-motion');

let introContext;
let scroll;
let pendingGsap;
let pendingLenis;
let viewRevision = 0;
let jumpRevision = 0;

function stopScroll() {
  jumpRevision++;
  scroll?.destroy();
  scroll = null;
}

function stopMotion() {
  viewRevision++;
  introContext?.revert();
  introContext = null;
  stopScroll();
  delete resources.querySelector('[data-spotlight]')?.dataset.spotlight;
}

function loadGsap() {
  pendingGsap ??= new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = new URL('./vendor/gsap/gsap.min.js',import.meta.url).href;
    script.onload = () => resolve(window.gsap);
    script.onerror = reject;
    document.head.append(script);
  });
  return pendingGsap;
}

async function enterHome(firstVisit) {
  const revision = viewRevision;
  try {
    const gsap = await loadGsap();
    if (revision !== viewRevision || reduced()) return;

    introContext = gsap.context(() => {
      const timeline = gsap.timeline({defaults:{ease:'power4.out',clearProps:'transform,opacity'}});
      timeline.fromTo(photo,{scale:firstVisit ? 1.075 : 1.035},{scale:1,duration:firstVisit ? .56 : .29},0);
      if (firstVisit) {
        timeline.fromTo(title,{y:18,opacity:.68},{y:0,opacity:1,duration:.42},.035);
      }
    },intro);
  } catch {
    // The cover stays visible when motion scripts are unavailable.
  }
}

async function jumpToResources(event) {
  stopScroll();
  const revision = jumpRevision;
  resourcesTitle.focus({preventScroll:true});
  if (event.detail === 0 || reduced()) {
    resourcesTitle.scrollIntoView({behavior:'instant',block:'start'});
    return;
  }

  try {
    pendingLenis ??= import('./vendor/lenis/lenis.mjs');
    const {default:Lenis} = await pendingLenis;
    if (revision !== jumpRevision) return;

    scroll = new Lenis({autoRaf:true,smoothWheel:false,anchors:false,respectReducedMotion:true});
    scroll.scrollTo(resourcesTitle,{
      duration:.48,
      easing:phase => 1 - (1-phase)**4,
      onComplete:() => {
        // Let Lenis finish its current frame before removing its scroll listeners.
        queueMicrotask(() => { if (revision === jumpRevision) stopScroll(); });
      },
    });
  } catch {
    if (revision === jumpRevision) resourcesTitle.scrollIntoView({behavior:'instant',block:'start'});
  }
}

window.addEventListener('chira-view-change',({detail}) => {
  stopMotion();
  if (detail.view === 'inicio' && detail.animate) void enterHome(detail.firstVisit);
});
systemMotion.addEventListener('change',stopMotion);
window.addEventListener('chira-reading-change',() => { if (reduced()) stopMotion(); });
window.addEventListener('pagehide',stopMotion);
for (const name of ['wheel','pointerdown','keydown']) {
  window.addEventListener(name,() => { if (scroll) stopScroll(); },{passive:true,capture:true});
}

document.querySelector('[data-home-jump]').addEventListener('click',jumpToResources);

resources.addEventListener('pointermove',event => {
  if (event.pointerType !== 'mouse' || !precisePointer.matches || reduced()) return;
  const card = event.target.closest('.home-resource');
  if (!card) return;
  const bounds = card.getBoundingClientRect();
  const glow = card.querySelector('.home-resource-glow');
  glow.style.transform = `translate3d(${event.clientX-bounds.left}px,${event.clientY-bounds.top}px,0)`;
  card.dataset.spotlight = '';
});

resources.addEventListener('pointerout',event => {
  const card = event.target.closest('.home-resource');
  if (card && !card.contains(event.relatedTarget)) delete card.dataset.spotlight;
});
