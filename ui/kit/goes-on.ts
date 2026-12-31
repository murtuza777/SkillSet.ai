/**
 * For everything that scrolls inside its own frame: `data-goes-on` is there as long as something is hidden below
 * the edge, so the styles can let it fade there. At the end it is gone. Used as a `ref`.
 */
export const goesOn = (box: HTMLElement | null) => {
  if (!box) return;
  const look = () => { box.toggleAttribute('data-goes-on', box.scrollHeight - box.clientHeight - box.scrollTop > 8); };
  const size = new ResizeObserver(look);
  const measure = () => { size.observe(box); for (const child of box.children) size.observe(child); look(); };
  const change = new MutationObserver(measure);
  measure();
  // What flies in makes the box longer for a moment, so look again when it has landed.
  change.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  box.addEventListener('scroll', look, { passive: true });
  return () => { size.disconnect(); change.disconnect(); box.removeEventListener('scroll', look); };
};
