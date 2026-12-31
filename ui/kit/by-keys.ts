/** People who play with the keyboard find the next thing already in their hands. */
let keys = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => { keys = true; }, true);
  window.addEventListener('pointerdown', () => { keys = false; }, true);
}
export const byKeys = () => keys;
