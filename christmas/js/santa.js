(() => {
  const app = document.getElementById("app");
  // Honor system: pick your name, open your box. The pick is remembered on this device.
  const PICK_KEY = "xmas.santa";
  const pickStore = {
    get() { try { return localStorage.getItem(PICK_KEY) || ""; } catch { return ""; } },
    set(v) { try { v ? localStorage.setItem(PICK_KEY, v) : localStorage.removeItem(PICK_KEY); } catch {} },
  };
  // A device signed in on the RSVP page starts on that guest's name.
  const rsvpId = (() => { try { return (localStorage.getItem("xmas.token") || "").split(".")[0]; } catch { return ""; } })();
  let players = [];       // GET /api/santa
  let data = null;        // POST /api/santa result
  let opened = false;

  function viewPick(msg) {
    app.innerHTML = `<section class="card festive">
      <h2>Select your name</h2>
      <p class="lead">Then open your box. Only open your own.</p>
      <ul class="names">${players.map((p) => `
        <li><button data-pick="${p.id}">${esc(p.name)}</button></li>`).join("")}
      </ul>
      <p class="hint" style="margin-top:1rem">Name missing? You're not in this year's draw. Contact the host.</p>
      <p class="err" role="alert">${esc(msg || "")}</p>
    </section>`;
  }

  function viewMatch() {
    const m = data.match;
    const p = data.party;
    app.innerHTML = `<section class="card festive">
      <div class="owner"><span>Secret Santa box for</span><b>${esc(data.name)}</b></div>
      ${opened
        ? `<div class="match"><div class="for">You're buying for</div><div class="who">${esc(m.name)}</div>
            ${m.number ? `<p class="gift-num">Write <b>#${m.number}</b> on the gift instead of their name.</p>` : ""}
            ${m.hints ? `<blockquote>${esc(m.hints)}</blockquote>` : `<p class="muted small">No gift ideas listed.</p>`}
          </div>
          <ul class="summary" style="margin-top:1rem">
            ${data.number ? `<li><span class="k">Your number</span><span class="v">#${data.number} <span class="muted small">· your gift will be marked with this</span></span></li>` : ""}
            ${p.budget ? `<li><span class="k">Budget</span><span class="v">${esc(p.budget)}</span></li>` : ""}
            ${data.finalDate ? `<li><span class="k">Party</span><span class="v">${esc(fmtDate(data.finalDate))}</span></li>` : ""}
          </ul>
          ${p.santaNote ? `<p class="note" style="margin-top:1rem">${esc(p.santaNote)}</p>` : ""}
          <p class="center"><button class="btn link" data-act="hide">Hide</button></p>`
        : `<p class="lead center">Only ${esc(firstWord(data.name))} should open this. Tap the gift to see who you're buying for, and keep it to yourself.</p>
          <button class="reveal" data-act="open"><span>Open</span></button>`}
    </section>
    <p class="muted small center"><button class="btn link" data-act="switch">Not ${esc(firstWord(data.name))}? Pick another name</button></p>`;
  }

  const firstWord = (s) => String(s).trim().split(/\s+/)[0];

  function viewNotLive() {
    app.innerHTML = `<section class="card"><h2>Not live yet</h2><p class="muted">Names haven't been drawn. The host will share this link when Secret Santa is live.</p><p><a class="btn ghost" href="../">Back to the RSVP</a></p></section>`;
  }

  function viewError(msg) {
    app.innerHTML = `<section class="card"><h2>Something went wrong</h2><p class="muted">${esc(msg)}</p><button class="btn ghost" data-act="retry">Try again</button></section>`;
  }

  async function open(id) {
    try {
      data = await Api.call("POST", "/api/santa", { guestId: id });
      pickStore.set(id);
      opened = false;
      viewMatch();
      scrollTo(0, 0);
    } catch (e) {
      if (e.status === 409) return viewNotLive();
      pickStore.set(null);
      viewPick(e.message);
    }
  }

  async function start() {
    app.innerHTML = `<div class="spinner" role="status" aria-label="Loading"></div>`;
    try {
      players = (await Api.call("GET", "/api/santa")).players;
    } catch (e) {
      return e.status === 409 ? viewNotLive() : viewError(e.message);
    }
    const known = [pickStore.get(), rsvpId].find((id) => id && players.some((p) => p.id === id));
    if (known) open(known);
    else viewPick();
  }

  app.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pick) {
      b.disabled = true;
      return open(b.dataset.pick);
    }
    switch (b.dataset.act) {
      case "open": opened = true; return viewMatch();
      case "hide": opened = false; return viewMatch();
      case "retry": return start();
      case "switch":
        pickStore.set(null);
        data = null;
        opened = false;
        return viewPick();
    }
  });

  if (!Api.configured) {
    app.innerHTML = `<section class="card"><h2>Not configured</h2><p class="muted">Set <code>API_DEFAULT</code> in <code>christmas/js/api.js</code> to the Worker URL.</p></section>`;
  } else {
    start();
  }
})();
