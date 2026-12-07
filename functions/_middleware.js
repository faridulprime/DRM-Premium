/**
 * Global DRM page shell and shared UI preference assets.
 * API and other non-HTML responses pass through unchanged.
 */
const SHELL_CSS = '<link rel="stylesheet" href="/assets/css/pages/site-shell.css?v=site-shell-ui-prefs-5">';
const PREF_CSS = '<link rel="stylesheet" href="/assets/css/pages/ui-preferences.css?v=ui-controls-170-5">';
const PREF_SCHEMA = '<script src="/assets/js/ui-preference-schema.js?v=ui-controls-170-5"></script>';
const SHELL_SCRIPT = '<script src="/assets/js/pages/site-shell.js?v=site-shell-ui-prefs-5" defer></script>';

export async function onRequest(context) {
  const response = await context.next();
  if (new URL(context.request.url).pathname.startsWith("/ui-customization")) return response;
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return response;

  let html = await response.text();
  html = html.replace(/(site-shell\.css\?v=)[^"'\s>]*/g, "$1site-shell-ui-prefs-5");
  html = html.replace(/(site-shell\.js\?v=)[^"'\s>]*/g, "$1site-shell-ui-prefs-5");
  html = html.replace(/(ui-preference-schema\.js\?v=)[^"'\s>]*/g, "$1ui-controls-170-5");
  html = html.replace(/(ui-preferences\.css\?v=)[^"'\s>]*/g, "$1ui-controls-170-5");

  if (!html.includes("/assets/css/pages/site-shell.css")) {
    html = html.replace("</head>", SHELL_CSS + "</head>");
  }
  if (!html.includes("/assets/css/pages/ui-preferences.css")) {
    const shellStyle = /<link\b[^>]*href=["'][^"']*\/assets\/css\/pages\/site-shell\.css[^"']*["'][^>]*>/i;
    html = shellStyle.test(html)
      ? html.replace(shellStyle, match => match + PREF_CSS)
      : html.replace("</head>", PREF_CSS + "</head>");
  }

  if (!html.includes("/assets/js/ui-preference-schema.js")) {
    const shellScript = /<script\b[^>]*src=["'][^"']*\/assets\/js\/pages\/site-shell\.js[^"']*["'][^>]*><\/script>/i;
    html = shellScript.test(html)
      ? html.replace(shellScript, match => PREF_SCHEMA + match)
      : html.replace("</body>", PREF_SCHEMA + SHELL_SCRIPT + "</body>");
  }
  if (!html.includes("/assets/js/pages/site-shell.js")) {
    html = html.replace("</body>", SHELL_SCRIPT + "</body>");
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
