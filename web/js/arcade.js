// Integration with the arcade launcher (github.com/rom/arcadelauncher). The
// launcher frames the game and injects its bridge script, which handles
// hold-Esc-to-exit, the shared key mapping and the language. This module
// adds an explicit "back to the arcade" action.
export const framed = (() => { try { return window.parent && window.parent !== window; } catch { return true; } })();

function launcherOrigin() {
  try { return document.referrer ? new URL(document.referrer).origin : '*'; } catch { return '*'; }
}

export function exitToArcade(arcadeURL) {
  if (framed) {
    // the same message the bridge sends when Esc is held long enough
    window.parent.postMessage({ source: 'arcade-bridge', type: 'exit', reason: 'menu' }, launcherOrigin());
    return;
  }
  if (arcadeURL) location.href = arcadeURL;
}
