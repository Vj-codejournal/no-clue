/**
 * Marks elements with data-onscreen (now visible) and data-seen (was visible
 * once). CSS reads both: loops stop off screen and entrances play once. No
 * React state changes, so scrolling never causes a render.
 */
let observer: IntersectionObserver | null = null;

const watch = (): IntersectionObserver =>
  (observer ??= new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!(target instanceof HTMLElement)) continue;
        target.dataset['onscreen'] = String(isIntersecting);
        const enough = target.dataset['seenAt'] === 'edge' ? isIntersecting : intersectionRatio >= 0.35;
        if (enough) target.dataset['seen'] = '';
      }
    },
    { threshold: [0, 0.35] },
  ));

/** A ref for any element whose animation depends on being on screen. */
export const onScreen = (element: HTMLElement | null) => {
  if (!element) return;
  watch().observe(element);
  return () => watch().unobserve(element);
};

let scout: IntersectionObserver | null = null;

/** Marks an element with data-near once it is about a screen away, the way loading="lazy" does for an <img>. */
export const nearby = (element: HTMLElement | null) => {
  if (!element) return;
  scout ??= new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !(target instanceof HTMLElement)) continue;
        target.dataset['near'] = '';
        scout?.unobserve(target);
      }
    },
    { rootMargin: '1000px 0px' },
  );
  scout.observe(element);
  return () => scout?.unobserve(element);
};
