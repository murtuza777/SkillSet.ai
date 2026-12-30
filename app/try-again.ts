/**
 * A page can ask for a file that is not there: in the seconds while a new version goes live, or when it was opened
 * before that. Then this fetches the file again, past the browser's memory, and loads the page once more.
 * The game is saved, so the player goes on where they were. Without net it waits, and it never reloads more than three times.
 * It has to run before all other scripts, so it is plain text in the head of the page.
 */
export const TRY_AGAIN = `(function () {
  var busy = false;
  function reload() {
    try { var n = Number(sessionStorage.getItem('again')) || 0; if (n > 2) return; sessionStorage.setItem('again', n + 1); location.reload(); } catch (e) {}
  }
  function look(url, tries) {
    fetch(url, { cache: 'reload' }).then(function (answer) { return answer.status; }, function () { return 0; }).then(function (status) {
      if (status === 200 || (status === 404 && tries > 2)) reload();
      else if (tries < 20) setTimeout(function () { look(url, tries + 1); }, 1500);
    });
  }
  addEventListener('error', function (event) {
    var from = event.target, url = from && (from.src || from.href);
    if (busy || typeof url !== 'string' || url.indexOf('/_next/static/') < 0) return;
    busy = true;
    look(url, 0);
  }, true);
  setTimeout(function () { try { sessionStorage.removeItem('again'); } catch (e) {} }, 60000);
})()`;
