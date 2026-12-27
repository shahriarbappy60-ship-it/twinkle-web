export const THEME_STORAGE_KEY = "theme";

/**
 * Pure static JS string injected in <head> before paint.
 * Deliberately NOT a serialized function (Function.prototype.toString),
 * so esbuild keepNames (__name helper) can never break it in Cloudflare Workers.
 */
export const THEME_INIT_SCRIPT =
  `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${THEME_STORAGE_KEY}");var r=(t==="dark"||t==="light")?t:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");if(r==="dark"){d.classList.add("dark");}else{d.classList.remove("dark");}d.style.colorScheme=r;}catch(e){}})();`;
