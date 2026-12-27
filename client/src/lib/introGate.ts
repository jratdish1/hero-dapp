/** localStorage key written by ExplainerVideoModal when its intro + disclaimer flow ends. */
export const EXPLAINER_COMPLETED_KEY = 'hero-dapp-intro-completed';
/**
 * True while the explainer modal still owns the first visit. If storage is
 * unavailable the explainer cannot record completion either, so it keeps showing
 * and this overlay yields to it.
 */
export function isExplainerIntroPending(): boolean {
  try {
    return !window.localStorage.getItem(EXPLAINER_COMPLETED_KEY);
  } catch {
    return true;
  }
}
