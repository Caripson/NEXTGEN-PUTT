/** Read the platform's safe area only at the start of a gesture. A resize
 * or orientation change cancels the gesture and the next press remeasures.
 * This standalone reader also runs in the browser in the safe-area probe. */
export function gripEdges(control: Element) {
  const style = getComputedStyle(control)
  return {
    top: parseFloat(style.getPropertyValue('--grip-top')) || 0,
    bottom: parseFloat(style.getPropertyValue('--grip-bottom')) || 0,
    left: parseFloat(style.getPropertyValue('--grip-left')) || 0,
    right: parseFloat(style.getPropertyValue('--grip-right')) || 0,
  }
}
