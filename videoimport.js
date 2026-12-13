// Statistikk V2. Bruk aktiv økt, kamp og lag. Én transaksjon per import.
(() => {
  const types = new Map(
    Object.entries({
      rec: ["Mottak", "012"],
      opp: ["Motstanders mottak", "012"],
      srv: ["Serve", "FIE"],
      att: ["Angrep", "012B"],
      blk: ["Blokk", "P"],
      btc: ["Blokktouch", "T"],
    }),
  );
  function requireOk(ok, msg) {
    if (!ok) throw Error(msg);
  }
  function rows(file, match, players, user, existing) {
    requireOk(
      match.is_test === true && user && match.id && match.context_id,
      "Velg en testkamp og logg inn.",
    );
    requireOk(
      file.format === "rv-video/1" &&
        /^[a-z0-9-]{1,100}$/.test(file.videoId) &&
        typeof file.videoId === "string" &&
        Array.isArray(file.events) &&
        file.events.length &&
        file.events.length <= 1000,
      "Ugyldig eller tom videofil. Bruk «Til statistikk» i videoanalysen.",
    );
    const seen = new Set(),
      counts = new Map();
    return file.events
      .map((e) => {
        const spec = types.get(e.type);
        requireOk(
          spec &&
            typeof e.code === "string" &&
            e.code.length === 1 &&
            spec[1].includes(e.code) &&
            e.checked === true &&
            Number.isInteger(e.set) &&
            e.set >= 1 &&
            e.set <= 5 &&
            Number.isInteger(e.rally) &&
            e.rally > 0 &&
            e.rally < 10000 &&
            Number.isInteger(e.ms) &&
            e.ms >= 0 &&
            e.ms < 86400000 &&
            typeof e.jersey === "string" &&
            /^[1-9][0-9]?$/.test(e.jersey),
          "Ugyldig hendelse eller manglende godkjenning.",
        );
        const key = [e.set, e.ms, e.type, e.jersey].join("/");
        requireOk(!seen.has(key), "Samme hendelse finnes flere ganger.");
        seen.add(key);
        requireOk(
          !existing.some((x) => x.set_no === e.set && x.type === e.type),
          "Sett " +
            e.set +
            " har allerede registreringer for " +
            spec[0].toLowerCase() +
            ". Ingen data lagt inn.",
        );
        const own = e.type !== "opp";
        const roster = players.filter(
          (p) =>
            p.context_id === match.context_id &&
            !p.archived &&
            Number(p.jersey) === Number(e.jersey),
        );
        requireOk(
          !own || roster.length === 1,
          "Drakt #" + e.jersey + " må finnes nøyaktig én gang i aktiv tropp.",
        );
        // Første sekvens er alltid 1 per sett/type. Unik DB-nøkkel avviser også samtidige gjenforsøk.
        const device_id = "video:" + e.set + ":" + e.type;
        return {
          id: crypto.randomUUID(),
          match_id: match.id,
          context_id: match.context_id,
          device_id,
          seq: 0,
          set_no: e.set,
          recorded_at: new Date().toISOString(),
          recorded_by: user,
          origin: "app",
          type: e.type,
          code: e.code,
          squad_player_id: own ? roster[0].id : null,
          opp_jersey: own ? null : e.jersey,
          name_at_time: own ? roster[0].name : null,
          legacy_id: [
            "rv1",
            file.videoId,
            e.set,
            e.rally,
            e.ms,
            e.type,
            e.jersey,
          ].join(":"),
        };
      })
      .sort(
        (a, b) =>
          a.set_no - b.set_no ||
          Number(a.legacy_id.split(":")[4]) - Number(b.legacy_id.split(":")[4]),
      )
      .map((r) => {
        r.seq = (counts.get(r.device_id) || 0) + 1;
        counts.set(r.device_id, r.seq);
        return r;
      });
  }
  async function read(request) {
    const { data, error } = await request;
    requireOk(!error, error?.message || "Kunne ikke lese kampdata.");
    return data;
  }
  async function prepare(client, slug, id, file) {
    const fake = window.__v2?.demo && window.__v2fake;
    const {
      data: { user },
    } = fake
      ? { data: { user: { id: "00000000-0000-0000-0000-0000000000c1" } } }
      : await client.auth.getUser();
    requireOk(user, "Logg inn på nytt.");
    const db = client.schema("stats");
    const single = async (request) => {
      const data = await read(request);
      requireOk(data.length === 1, "Velg ett gyldig lag og en testkamp.");
      return data[0];
    };
    const context = await single(
      db.from("contexts").select("id").eq("slug", slug),
    );
    const match = await single(
      db
        .from("matches")
        .select("id,context_id,is_test,home,away")
        .eq("context_id", context.id)
        .eq("legacy_id", id)
        .eq("is_test", true),
    );
    const players = await read(
      db
        .from("squad_players")
        .select("id,context_id,name,jersey,archived")
        .eq("context_id", context.id),
    );
    const existing = await read(
      db.from("events").select("set_no,type").eq("match_id", match.id),
    );
    requireOk(
      existing.length < 1000 &&
        existing.length + (file?.events?.length || 0) <= 1000,
      "For mange registreringer til sikker kontroll.",
    );
    return { match, batch: rows(file, match, players, user.id, existing) };
  }
  function open(current) {
    const { client, demo } = window.__v2 || {};
    if (!client || (demo && !window.__v2fake))
      return alert("Åpne en testkamp i innlogget beta.");
    const start = current();
    const box = document.createElement("dialog");
    box.style.cssText =
      "max-width:min(92vw,660px);border:0;border-radius:16px;padding:22px;color:#11253d;background:white";
    box.innerHTML =
      '<h2>Importer fra video</h2><p>Velg en kontrollert JSON-fil. Importen legger til hendelser i testkampen. Poeng og settresultat står uendret. Stans annen føring mens du importerer.</p><input type="file" accept=".json"><pre style="max-height:38vh;overflow:auto;white-space:pre-wrap" aria-live="polite"></pre><button disabled class="primary">Legg inn</button> <button class="secondary">Lukk</button>';
    const input = box.querySelector("input"),
      preview = box.querySelector("pre"),
      [save, close] = box.querySelectorAll("button");
    close.onclick = () => box.close();
    box.onclose = () => box.remove();
    document.body.append(box);
    box.showModal();
    let file, expected;
    const load = async () => {
      requireOk(
        JSON.stringify(start) === JSON.stringify(current()) &&
          window.__v2.client === client,
        "Kampen eller økten er byttet.",
      );
      return prepare(client, start.slug, start.id, file);
    };
    const signature = ({ match, batch }) =>
      JSON.stringify([match, batch.map(({ id, recorded_at, ...r }) => r)]);
    input.onchange = async () => {
      save.disabled = true;
      input.disabled = true;
      try {
        const chosen = input.files[0];
        requireOk(chosen && chosen.size <= 1000000, "Velg en fil under 1 MB.");
        file = JSON.parse(await chosen.text());
        const plan = await load();
        expected = signature(plan);
        const { match, batch } = plan;
        preview.textContent =
          file.videoId +
          " → " +
          match.home +
          " – " +
          match.away +
          "\n\n" +
          batch
            .map((r) => {
              const [, , s, n, ms, , nr] = r.legacy_id.split(":");
              return (
                "S" +
                s +
                " · B" +
                n +
                " · " +
                ms / 1000 +
                " s · #" +
                nr +
                " " +
                (r.name_at_time || "") +
                " · " +
                types.get(r.type)[0] +
                " " +
                r.code
              );
            })
            .join("\n");
        save.textContent =
          "Legg inn " +
          batch.length +
          (batch.length === 1 ? " hendelse" : " hendelser");
        save.disabled = false;
      } catch (e) {
        preview.textContent = e.message;
      } finally {
        input.disabled = false;
      }
    };
    save.onclick = async () => {
      save.disabled = input.disabled = close.disabled = true;
      box.oncancel = (e) => e.preventDefault();
      try {
        const plan = await load();
        requireOk(
          expected === signature(plan) &&
            JSON.stringify(start) === JSON.stringify(current()),
          "Datagrunnlaget er endret. Les fila på nytt.",
        );
        await read(client.schema("stats").from("events").insert(plan.batch));
        preview.textContent =
          plan.batch.length +
          (plan.batch.length === 1 ? " hendelse" : " hendelser") +
          (demo
            ? " lagt inn i lokal demo. Velg Kampklipp etter at du har lukket dette vinduet."
            : " lagret. Statistikken oppdateres ved neste synkronisering.");
      } catch (e) {
        preview.textContent = e.message + " Kontroller kampen før nytt forsøk.";
        input.disabled = false;
      } finally {
        box.oncancel = null;
        close.disabled = false;
      }
    };
  }
  // Reopen imported actions using the local original. No file or playback link is stored.
  function replay(events) {
    const clips = events
      .map((ev) => {
        const parts = String(ev.id).split(":");
        if (
          parts.length !== 7 ||
          parts[0] !== "rv1" ||
          !types.has(ev.type) ||
          !Number.isFinite(+parts[4])
        )
          return null;
        return {
          video: parts[1],
          set: ev.set,
          rally: parts[3],
          time: +parts[4] / 1000,
          type: ev.type,
          nr: parts[6],
          code: ev.c,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.time - b.time);
    if (!clips.length)
      return alert("Ingen importerte videohendelser i denne kampen.");
    const d = document.createElement("dialog");
    d.style.cssText =
      "max-width:min(92vw,760px);width:100%;border:0;border-radius:16px;padding:18px;background:white;color:#172b43";
    d.innerHTML =
      '<button class="secondary" style="float:right">Lukk</button><h2>Kampklipp</h2><p>Velg originalfilen som hører til video-ID-en. Filen spilles lokalt.</p><select aria-label="Video"></select> <input type="file" accept="video/*"><video style="width:100%;max-height:44vh;background:#101822;margin:12px 0" controls playsinline muted></video><select aria-label="Spiller"></select> <select aria-label="Ferdighet"></select><p role="status"></p><div style="max-height:24vh;overflow:auto;display:grid;gap:6px"></div>';
    const [source, player, skill] = d.querySelectorAll("select"),
      input = d.querySelector("input"),
      v = d.querySelector("video"),
      list = d.querySelector("div"),
      status = d.querySelector("p[role]");
    const clear = () => {
      v.pause();
      if (v.src) URL.revokeObjectURL(v.src);
      v.removeAttribute("src");
      v.load();
      input.value = "";
    };
    for (const id of new Set(clips.map((c) => c.video)))
      source.add(new Option(id, id));
    player.add(new Option("Alle spillere", ""));
    for (const n of new Set(clips.map((c) => c.nr)))
      player.add(new Option("#" + n, n));
    skill.add(new Option("Alle ferdigheter", ""));
    for (const [key, [name]] of types) skill.add(new Option(name, key));
    let stopAt = Infinity;
    v.ontimeupdate = () => {
      if (v.currentTime >= stopAt) {
        v.pause();
        stopAt = Infinity;
      }
    };
    v.onerror = () => {
      status.textContent = "Videoen kan ikke spilles av.";
    };
    function show() {
      const shown = clips.filter(
        (c) =>
          c.video === source.value &&
          (!player.value || player.value === c.nr) &&
          (!skill.value || skill.value === c.type),
      );
      list.replaceChildren();
      status.textContent =
        shown.length + (shown.length === 1 ? " hendelse" : " hendelser");
      for (const c of shown) {
        const b = document.createElement("button");
        b.className = "secondary";
        b.textContent =
          "S" +
          c.set +
          " · Ball " +
          c.rally +
          " · #" +
          c.nr +
          " · " +
          types.get(c.type)[0] +
          " " +
          c.code +
          " · " +
          c.time +
          " s";
        b.onclick = async () => {
          if (!v.readyState || c.time > v.duration) {
            status.textContent = "Velg riktig originalvideo først.";
            return;
          }
          v.currentTime = Math.max(0, c.time - 3);
          stopAt = c.time + 2;
          try {
            await v.play();
          } catch {
            status.textContent = "Trykk på spill i videoen.";
          }
        };
        list.append(b);
      }
    }
    input.onchange = () => {
      const file = input.files[0];
      clear();
      if (file) v.src = URL.createObjectURL(file);
    };
    source.onchange = () => {
      clear();
      show();
    };
    player.onchange = skill.onchange = show;
    d.onclose = () => {
      clear();
      d.remove();
    };
    d.querySelector("button").onclick = () => d.close();
    document.body.append(d);
    show();
    d.showModal();
  }
  if (typeof module !== "undefined" && module.exports)
    module.exports = { rows, prepare };
  else window.Videoimport = { open, replay };
})();
