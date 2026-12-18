
/* URL de la página de Ko-fi (aparece en la portada y en Opciones del menú
 * VR). Crea la cuenta en ko-fi.com y pon aquí TU dirección. */
window.PP_KOFI_URL = 'https://ko-fi.com/escala3d';
/* Endpoint de telemetría anónima (POST JSON por lotes). ROUTING POR HOST
 * (v3.6.5-SDK6, ronda 7): en desarrollo (localhost / 127.0.0.1 / ::1) los
 * lotes van al receptor LOCAL /api/telemetria (Next.js, con lectura y panel
 * en /telemetria); en producción (github.io, Cloudflare, …) van al Worker.
 * VACÍO (sin endpoint) = los eventos SOLO se encolan en el dispositivo y
 * no se envían a nadie. */
window.PP_TELEMETRY_ENDPOINT =
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    ? '/api/telemetria'
    : 'https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele';
/* MJ1c · FUENTE BASE (petición del dueño): arranca la carga de Outfit
 * SemiBold — el preload del head ya la baja; esto la confirma ante el
 * FontFaceSet para que el LIENZO la use desde el primer frame en vez de
 * caer al fallback del sistema. Nunca rompe el boot. */
try {
  if (document.fonts && document.fonts.load)
    document.fonts.load('600 24px Outfit');
} catch (eFont) { /* */ }
document.addEventListener('DOMContentLoaded', function () {
  var kb = document.getElementById('kofibtn');
  if (kb) kb.addEventListener('click', function () {
    try { window.open(window.PP_KOFI_URL, '_blank', 'noopener'); } catch (e) { /* */ }
  });
});
