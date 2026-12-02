/** Focuses a throwaway input inside `host` now, within the tap. iOS raises the keyboard only for a
 * focus() made inside the gesture, and a field that mounts a frame later is too late; iOS keeps the
 * keyboard up when that field takes focus from the proxy. */
export function raiseKeyboardFromTap(host: HTMLElement) {
  const proxy = document.createElement("input");
  proxy.setAttribute("aria-hidden", "true");
  proxy.tabIndex = -1;
  // 16px stops iOS zooming on focus; the input is invisible and takes no space.
  proxy.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0";
  host.appendChild(proxy);
  proxy.focus();
  setTimeout(() => proxy.remove(), 1000);
}
