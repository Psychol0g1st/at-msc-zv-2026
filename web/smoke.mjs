// Böngészős próba a kész, egyfájlos oldalon.
//   node smoke.mjs ../study-hub/index.html
// Böngésző: CHROME=/ut/a/chromehoz, alapból a rendszer Chrome-ja vagy Chromiuma.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { foundationMarker } from "./foundations.mjs";

const file = resolve(process.argv[2] ?? "../study-hub/index.html");
const url = pathToFileURL(file).href;
const content = JSON.parse(readFileSync(new URL("./src/generated/content.json", import.meta.url), "utf8"));
const executablePath = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/sbin/chromium"].find((p) => p && existsSync(p));
const browser = await chromium.launch({ executablePath });
const KEY = "at_msc_zv_2026_state_v1";
const problems = [];

async function open(opts = {}, seed) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  if (seed) await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${page.url().split("#")[1]}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`${page.url().split("#")[1]}: ${m.text()}`));
  await page.goto(url);
  await page.waitForSelector("h1");
  return page;
}
const go = async (page, route) => {
  await page.evaluate((r) => { location.hash = `/${r}`; }, route);
  await page.waitForTimeout(60);
};
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const step = async (name, fn) => { await fn(); console.log(`rendben  ${name}`); };

const pages = ["", "tetelek", "kartyak", "kartyak/lista", "felelet", "felelet/E3", "jatekok", "osszehasonlitas", "fogalmak", "fogalmak/roviditesek", "fogalmak/alapok", "terv", "beallitasok"];
const topics = content.topics.map((t) => `tetel/${t.id}`);
const labs = ["hozzaferes", "lepeshossz", "tultanulas", "kuszob", "k-kozep", "fokomponens", "rendelkezesre-allas"];
const games = [...labs, ...content.games.sort.map((g) => g.id), ...content.games.order.map((g) => g.id)].map((id) => `jatekok/${id}`);
const lessons = content.topics.flatMap((t) => t.subs.map((s) => `lecke/${s.id}`));
assert.equal(new Set(content.foundations.flatMap((f) => f.subs)).size, lessons.length);
assert.equal(new Set(content.visuals.flatMap((v) => v.subs)).size, lessons.length);

for (const width of [360, 820, 1440]) {
  await step(`minden oldal hiba, törött képlet és kilógás nélkül, ${width} px`, async () => {
    const page = await open({ viewport: { width, height: 850 } });
    for (const r of [...pages, ...topics, ...games, ...lessons]) {
      await go(page, r);
      const bad = await page.evaluate(() => {
        const main = document.querySelector("main");
        const clone = main.cloneNode(true);
        clone.querySelectorAll("pre, code, .katex").forEach((n) => n.remove());
        const text = clone.textContent;
        return {
          over: document.documentElement.scrollWidth - innerWidth,
          katex: main.querySelectorAll(".katex-error").length,
          raw: /\\\(|\\\)|\\\[|\*\*|undefined|NaN|\[object/.exec(text)?.[0],
          h1: !!main.querySelector("h1, h2"),
          ...(location.hash.startsWith("#/lecke/") && { extras: !!main.querySelector("[data-foundations-panel]") && !!main.querySelector("[data-visual]") }),
        };
      });
      if (bad.over > 0 || bad.katex || bad.raw || !bad.h1 || bad.extras === false) problems.push(`${width}px /${r}: ${JSON.stringify(bad)}`);
    }
    await page.context().close();
  });
}

await step("a korábbi oldal haladása megmarad", async () => {
  const last = Date.now() - 2 * 86400000;
  const old = {
    schemaVersion: 1, examDate: content.meta.examDate, updatedAt: "2026-12-28T08:00:00Z",
    topics: [{ id: "E1", status: "amber", oralScore: 11, recallAttempts: 2, lastReviewed: "2026-12-28T08:00:00Z", notes: "saját jegyzet", subtopics: [{ id: "E1.1", status: "green", lastReviewed: "2026-12-20T08:00:00Z" }] }],
    cardStates: { "e1-001": { S: 1.3, D: 5.2, reps: 1, lapses: 0, last, due: last + 3600e3, lastRating: 3 }, "e1-002": { S: 9, D: 4, reps: 3, lapses: 0, last, due: last + 30 * 86400000, lastRating: 4 } },
    doneDays: { "2026-12-28": true }, history: [{ at: "2026-12-28T08:00:00Z", topic: "E1", score: 11, rubric: {} }],
  };
  const page = await open({}, old);
  assert.match(await page.innerText("main"), /1 ismétlés/);
  assert.match(await page.innerText("main"), /1 altétel vár visszakérdezésre/);
  await go(page, "tetel/E1");
  assert.equal(await page.inputValue("textarea"), "saját jegyzet");
  await go(page, "kartyak");
  await page.keyboard.press("Space");
  await page.waitForSelector("text=Újra");
  await page.keyboard.press("3");
  await page.waitForTimeout(100);
  const s = await stored(page);
  assert.equal(s.cardStates["e1-001"].reps, 2);
  assert.ok(s.cardStates["e1-001"].S > 1.3, "a stabilitás nő sikeres felidézés után");
  assert.deepEqual(s.cardStates["e1-002"], old.cardStates["e1-002"]);
  assert.equal(s.history.length, 1);
  assert.equal(s.topics[0].subtopics[0].status, "green");
  assert.deepEqual(await page.evaluate((k) => JSON.parse(localStorage.getItem(`${k}_backup`)), KEY), old);
  await page.context().close();
});

await step("lecke: tipp, kvíz, kérdések, javaslat, mentés, újratöltés", async () => {
  const page = await open();
  await go(page, "lecke/E4.4");
  await page.click("text=Megvan a tippem");
  await page.click("text=Elmondtam, összevetem");
  for (const box of await page.locator("main input[type=checkbox]").all()) await box.check();
  const lesson = content.topics[3].subs[3].lesson;
  for (const [i, q] of lesson.quiz.entries()) await page.locator("fieldset").nth(i).locator("button").nth(q.correct).click();
  for (let i = 0; i < lesson.questions.length; i++) await page.locator("text=Válasz megnézése").first().click();
  for (const b of await page.locator("button", { hasText: /^Ment$/ }).all()) await b.click();
  assert.match(await page.innerText("main"), /alapján: biztos/);
  await page.locator("button", { hasText: /^\s*Biztos/ }).click();
  await page.reload();
  await page.waitForSelector("h1");
  assert.equal((await stored(page)).topics[3].subtopics[3].status, "green");
  await page.context().close();
});

await step("kártyák: a napi új keret elfogy, utána a pakli szól", async () => {
  const page = await open();
  await go(page, "kartyak");
  let n = 0;
  while ((await page.locator("main button", { hasText: /^Válasz$/ }).count()) && n < 80) {
    await page.keyboard.press("Space");
    await page.keyboard.press("4");
    await page.waitForTimeout(15);
    n++;
  }
  assert.ok(n > 5 && n < 80, `napi keret: ${n}`);
  assert.match(await page.innerText("main"), /Mára kész vagy/);
  assert.equal(Object.keys((await stored(page)).cardStates).length, n);
  await page.context().close();
});

await step("próbafelelet: húzás, pontozás, mentés", async () => {
  const page = await open();
  await go(page, "felelet");
  await page.click("text=Tételhúzás");
  await page.click("text=Kész a vázlat, felelek");
  await page.click("text=Befejeztem, jöhetnek a kérdések");
  await page.click("text=Tovább az értékeléshez");
  for (const row of await page.locator('[role=group][aria-label*="1–4 pont"]').all()) await row.locator("button").nth(2).click();
  await page.click("text=Eredmény mentése");
  const s = await stored(page);
  assert.equal(s.history[0].score, 12);
  assert.equal(s.topics.find((t) => t.id === s.history[0].topic).status, "amber");
  await page.context().close();
});

await step("játékok: minden válogató és sorrend végigjátszható, a hibás elem visszajön", async () => {
  const page = await open();
  const text = (html) => page.evaluate((h) => { const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim(); }, html);
  for (const [n, g] of content.games.sort.entries()) {
    await go(page, `jatekok/${g.id}`);
    const byText = new Map();
    for (const x of g.items) if (!x.text.includes('class="m')) byText.set((await text(x.text)).replace(/\s+/g, " "), x);
    const spoil = n === 0;
    let missed;
    for (let i = 0; i < Math.min(10, g.items.length); i++) {
      const shown = (await page.locator("main .prose").first().textContent()).trim().replace(/\s+/g, " ");
      const item = byText.get(shown);
      const pick = item ? (spoil && i === 0 ? (item.answer + 1) % g.options.length : item.answer) : 0;
      if (spoil && i === 0) missed = g.items.indexOf(item);
      await page.keyboard.press(String(pick + 1));
      await page.locator("main button.btn-main").click();
    }
    const r = (await stored(page)).games[g.id];
    assert.equal(r.of, Math.min(10, g.items.length));
    if (spoil) assert.deepEqual([r.last, r.missed], [r.of - 1, [missed]]);
    else if (byText.size === g.items.length) assert.equal(r.last, r.of, g.id);
  }
  for (const g of content.games.order) {
    await go(page, `jatekok/${g.id}`);
    for (const s of g.steps) {
      const want = s.includes('class="m') ? null : await text(s);
      const left = page.locator("main button.bg-sunken");
      const texts = (await left.allTextContents()).map((t) => t.trim());
      await left.nth(want ? texts.indexOf(want) : 0).click();
    }
    await page.click("text=Ellenőrzés");
    const r = (await stored(page)).games[g.id];
    if (!g.steps.some((s) => s.includes('class="m'))) assert.equal(r.last, g.steps.length, g.id);
  }
  await page.context().close();
});

await step("pomodoro: indul, túléli az újratöltést, egyszer számol, a kártyák billentyűit nem zavarja", async () => {
  const page = await open();
  const timer = () => page.evaluate(() => JSON.parse(localStorage.getItem("zv_pomodoro")));
  // Az óra végét közelebb hozzuk, és újratöltünk, mintha addig zárva lett volna az oldal.
  const endIn = async (p, ms) => {
    await p.evaluate((d) => { const t = JSON.parse(localStorage.getItem("zv_pomodoro")); localStorage.setItem("zv_pomodoro", JSON.stringify({ ...t, end: Date.now() + d })); }, ms);
    await p.reload();
    await p.waitForSelector("h1, h2");
  };
  const focus = async () => Object.values((await stored(page))?.focus ?? {})[0];
  await go(page, "kartyak");
  await page.click("aside >> text=Pomodoro");
  await page.keyboard.press("Space");
  await page.waitForSelector("text=Újra");
  await page.waitForTimeout(1300);
  assert.ok((await timer()).end, "a szóköz nem állítja meg az órát");
  assert.match(await page.innerText("aside [role=timer]"), /^24:5\d$/);
  assert.match(await page.title(), /^24:5\d \| Kártyák/);
  await page.click("aside >> [aria-label=Megállítás]");
  const left = (await timer()).left;
  await page.reload();
  await page.waitForSelector("aside >> text=megállítva");
  assert.equal((await timer()).left, left);
  await page.click("aside >> [aria-label=Folytatás]");

  // Két nyitott lap közül csak az egyik könyveli el a kört.
  const twin = await page.context().newPage();
  await twin.goto(url);
  await endIn(page, 2500);
  await page.waitForSelector("aside >> text=Vége a körnek");
  await twin.waitForSelector("aside >> text=Vége a körnek");
  assert.deepEqual(await focus(), { rounds: 1, min: 25 });
  await twin.close();
  const over = await timer();
  await page.evaluate((t) => localStorage.setItem("zv_pomodoro", JSON.stringify({ ...t, at: t.at - 9 * 3600e3 })), over);
  await page.reload();
  await page.waitForSelector("aside >> text=ma 1 kör, 25 perc");
  await page.evaluate((t) => localStorage.setItem("zv_pomodoro", JSON.stringify(t)), over);
  await page.reload();
  await page.click("aside >> text=Szünet, 5 perc");
  assert.match(await page.innerText("aside [role=timer]"), /^0[45]:/);
  await endIn(page, -1000);
  await page.waitForSelector("aside >> text=Vége a szünetnek");

  // A negyedik kör után (100 perc) hosszú szünet jön.
  for (let i = 2; i <= 4; i++) {
    await page.click("aside >> text=Új kör");
    await endIn(page, -1000);
    await page.waitForSelector(`aside >> text=Szünet, ${i === 4 ? 20 : 5} perc`);
  }
  assert.deepEqual(await focus(), { rounds: 4, min: 100 });

  // Órákkal később megnyitva nem számol, csak leáll.
  await page.click("aside >> text=Új kör");
  await endIn(page, -3 * 3600e3);
  await page.waitForSelector("aside >> text=ma 4 kör, 100 perc");
  assert.equal(await timer(), null);
  assert.equal((await focus()).rounds, 4);
  await page.context().close();
});

await step("egyedi pomodoro: mentés, rövid és hosszú szünet, aktív kör nem változik", async () => {
  const page = await open({ viewport: { width: 360, height: 760 }, hasTouch: true });
  const timer = () => page.evaluate(() => JSON.parse(localStorage.getItem("zv_pomodoro")));
  await page.getByRole("link", { name: "Pomodoro beállításai" }).first().tap();
  await page.locator("input[name=focus]").fill("37");
  await page.locator("input[name=rest]").fill("7");
  await page.locator("input[name=longRest]").fill("17");
  await page.locator("input[name=longAfter]").fill("60");
  await page.getByRole("button", { name: "Idők mentése" }).tap();
  const times = { focus: 37, rest: 7, longRest: 17, longAfter: 60 };
  assert.deepEqual((await stored(page)).settings.pomodoroCustom, times);
  await page.locator("input[name=focus]").fill("0");
  await page.getByRole("button", { name: "Idők mentése" }).tap();
  assert.deepEqual((await stored(page)).settings.pomodoroCustom, times);
  await page.reload();
  assert.equal(await page.locator("input[name=focus]").inputValue(), "37");
  await page.getByRole("button", { name: "Pomodoro, 37 perc" }).tap();
  assert.equal((await timer()).min, 37);
  const finish = async () => {
    await page.evaluate(() => {
      const t = JSON.parse(localStorage.getItem("zv_pomodoro"));
      localStorage.setItem("zv_pomodoro", JSON.stringify({ ...t, end: Date.now() - 1000 }));
    });
    await page.reload();
  };
  await finish();
  await page.getByRole("button", { name: "Szünet, 7 perc" }).tap();
  assert.equal((await timer()).min, 7);
  await finish();
  await page.getByRole("button", { name: "Új kör" }).tap();
  await page.getByRole("button", { name: "50 perc, 10 szünet" }).tap();
  assert.equal((await timer()).min, 37);
  await finish();
  await page.getByRole("button", { name: "Szünet, 17 perc" }).waitFor();
  await page.getByRole("button", { name: "Új kör" }).tap();
  assert.equal((await timer()).min, 50);
  assert.equal((await stored(page)).settings.pomodoroCustom, undefined);
  await page.context().close();
});

await step("pomodoro telefonon: a sáv nem takarja a kártya gombját", async () => {
  const page = await open({ viewport: { width: 360, height: 640 } });
  await page.click("main >> text=Pomodoro, 25 perc");
  await go(page, "kartyak");
  for (const over of [false, true]) {
    if (over) {
      await page.evaluate(() => { const t = JSON.parse(localStorage.getItem("zv_pomodoro")); localStorage.setItem("zv_pomodoro", JSON.stringify({ ...t, end: Date.now() - 1000 })); });
      await page.reload();
      await page.waitForSelector("[data-dock=over]");
    }
    const [dock, btn] = [await page.locator("[data-dock]").boundingBox(), await page.locator("main button", { hasText: /^Válasz$/ }).boundingBox()];
    assert.ok(btn.y + btn.height <= dock.y, `a gomb alja ${btn.y + btn.height}, a sáv teteje ${dock.y}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  }
  await page.context().close();
});

await step("rövidítések: buborék egérre és koppintásra, tételenként jó jelentéssel, kérdésben nem árulja el a választ", async () => {
  const page = await open();
  const tip = page.locator("[role=tooltip]");
  const hover = async (scope, term) => {
    await page.mouse.move(0, 0);
    await page.locator(`${scope} abbr`, { hasText: new RegExp(`^${term}$`) }).first().hover();
    await tip.waitFor();
    return tip.innerText();
  };
  // Ugyanaz a betűszó két tételben mást jelent.
  await go(page, "lecke/E1.5");
  assert.match(await hover("main .prose", "MAC"), /Mandatory Access Control/);
  await go(page, "lecke/E2.4");
  assert.equal(await tip.count(), 0, "lapváltáskor bezárul");
  for (const sub of ["E4.4", "G5.6"]) {
    await go(page, `lecke/${sub}`);
    const ids = content.topics.flatMap((t) => t.subs).find((s) => s.id === sub).abbr;
    assert.ok(ids.length > 0);
    assert.equal(await page.locator("main dl abbr").count() >= ids.length, true);
    const a = content.abbr[ids[0]];
    assert.ok((await hover("main", a.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).includes(a.full));
    const box = await tip.boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1440 && box.y + box.height <= 900, JSON.stringify(box));
  }
  await page.keyboard.press("Escape");
  assert.equal(await tip.count(), 0);

  // Kártya: a kérdésen felfedés előtt nincs buborék, utána van.
  const card = content.cards.find((c) => c.tier === 1 && c.front.includes("<abbr"));
  await go(page, `kartyak?altetel=${card.sub}`);
  for (let i = 0; i < 40 && !(await page.locator("article [data-quiet] abbr").count()); i++) { await page.keyboard.press("Space"); await page.keyboard.press("3"); await page.waitForTimeout(20); }
  const q = page.locator("article .prose abbr").first();
  await q.hover();
  await page.waitForTimeout(300);
  assert.equal(await tip.count(), 0, "a kérdés nem árulja el a választ");
  await page.keyboard.press("Space");
  await page.mouse.move(0, 0);
  await q.hover();
  await tip.waitFor();
  assert.equal(await page.locator("[data-quiet] abbr").count(), 0);

  // Fogalomtár: csak a rövidítések, keresés a teljes névre is.
  await go(page, "fogalmak/roviditesek");
  assert.equal(await page.locator("main dl > div").count(), content.abbr.length);
  await page.fill("input[type=search]", "multi-factor");
  assert.match(await page.locator("main dl > div").first().innerText(), /^MFA/);
  await page.context().close();

  const phone = await open({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  await go(phone, "lecke/E1.5");
  await phone.locator("main .prose abbr").first().tap();
  await phone.waitForSelector("[role=tooltip]");
  const b = await phone.locator("[role=tooltip]").boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 360 && b.y >= 0, JSON.stringify(b));
  await phone.locator("main h1").tap({ position: { x: 5, y: 5 } });
  await phone.waitForSelector("[role=tooltip]", { state: "detached" });
  await phone.context().close();
});

await step("Markdown-másolás: képletek, táblázat, kód, helyi Aldine és válaszok", async () => {
  const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: async (s) => { if (window.denyCopy) throw new Error("Nincs engedély"); window.lastCopy = s; },
    } });
  });
  await page.reload();
  const copy = async (label, scope = page) => {
    await page.evaluate(() => { window.lastCopy = ""; });
    await scope.getByRole("button", { name: label, exact: true }).tap();
    await page.waitForFunction(() => window.lastCopy);
    return page.evaluate(() => window.lastCopy);
  };
  const subs = content.topics.flatMap((t) => t.subs);
  await go(page, "lecke/E4.4?felidezes=1");
  assert.equal(await page.getByRole("button", { name: "Lecke másolása" }).count(), 0);
  await page.getByRole("button", { name: "Szöveg megnyitása" }).tap();
  const lesson = await copy("Lecke másolása");
  assert.match(lesson, /^# E4\.4 /);
  assert.match(lesson, /\$[^$\n]*\\frac\{/);
  assert.match(lesson, /^\| --- \| --- \| --- \|$/m);
  assert.match(lesson, /\*\*precizitás\*\*/i);
  assert.doesNotMatch(lesson, /<abbr|<span|class="katex|Aldine-szöveg/);
  const official = page.getByRole("button", { name: "Aldine-szöveg másolása" });
  assert.equal(await official.count(), content.meta.hasSource ? 1 : 0);
  if (content.meta.hasSource) {
    const source = await copy("Aldine-szöveg másolása");
    assert.match(source, /\*Aldine-szöveg\*/);
    const first = subs.find((s) => s.id === "E4.4").source.match(/<span class="m">([^<]+)<\/span>/)[1];
    const decoded = await page.evaluate((s) => new DOMParser().parseFromString(s, "text/html").body.textContent, first);
    assert.ok(source.includes(`$${decoded.trim()}$`));
  }
  await page.getByRole("button", { name: "Válasz megnézése" }).first().tap();
  assert.match(await copy("Válasz másolása"), /^\*\*Kérdés:\*\*/);

  const codeSub = subs.find((s) => s.lesson?.example.body.includes("<pre><code>"));
  const code = codeSub.lesson.example.body.match(/<pre><code>([\s\S]*?)<\/code><\/pre>/)[1];
  await go(page, `lecke/${codeSub.id}`);
  const rawCode = await page.evaluate((s) => new DOMParser().parseFromString(s, "text/html").body.textContent, code);
  assert.ok((await copy("Lecke másolása")).includes(`\x60\x60\x60\n${rawCode.replace(/\n$/, "")}\n\x60\x60\x60`));

  const cardSub = content.cards.find((c) => c.back.includes('<span class="m">')).sub;
  const cardIdx = content.cards.filter((c) => c.sub === cardSub).findIndex((c) => c.back.includes('<span class="m">'));
  await go(page, `kartyak/lista?altetel=${cardSub}`);
  const card = page.locator("main details").nth(cardIdx);
  assert.equal(await card.getByRole("button", { name: "Válasz másolása" }).count(), 0);
  await card.locator("summary").tap();
  assert.match(await copy("Válasz másolása", card), /\$[^$\n]+\$/);
  assert.match(await copy("Teljes kártya másolása", card), /\*\*Kérdés:\*\*[\s\S]*\*\*Válasz\*\*/);
  await page.evaluate(() => { window.denyCopy = true; document.execCommand = () => false; });
  await card.getByRole("button", { name: "Válasz másolása" }).tap();
  assert.match(await card.locator("textarea[readonly]").inputValue(), /\$[^$\n]+\$/);
  await page.context().close();
});

await step("Alapok: kapcsolódó fogalmak, keresés, egér, billentyűzet és érintés", async () => {
  const marker = foundationMarker([{ id: "rang", term: "Rang", forms: ["teljes oszloprang"], subs: ["E3.2"] }]);
  const fragment = '<code>rang</code><span class="m">rang</span><a href="#rang">rang</a><p>rangja és Teljes oszloprang, utána rang.</p>';
  const marked = marker(fragment, ["E3.2"]);
  assert.match(marked, /^<code>rang<\/code><span class="m">rang<\/span><a href="#rang">rang<\/a><p>rangja és <span data-found="rang"[^>]+>Teljes oszloprang<\/span>, utána rang\.<\/p>$/);
  assert.equal(marker(fragment, ["G5.1"]), fragment);
  const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await go(page, "lecke/E3.2");
  const panel = page.locator("[data-foundations-panel]");
  assert.equal(await panel.getAttribute("open"), null);
  const expected = content.foundations.filter((f) => f.subs.includes("E3.2"));
  assert.equal(await panel.locator("[data-foundation]").count(), expected.length);
  await panel.locator(":scope > summary").tap();
  await panel.locator("[data-foundation=rang] summary").tap();
  await panel.locator("[data-foundation=rang]", { hasText: "centiméterben és méterben" }).waitFor();
  const t = page.locator(".prose span[data-found=rang]").first();
  await t.tap();
  const popup = page.getByRole("dialog", { name: "Rang és lineáris függetlenség" });
  await popup.waitFor();
  const b = await popup.boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 390 && b.y >= 0 && b.y + b.height <= 844);
  await popup.getByRole("link", { name: "Részletes magyarázat" }).tap();
  await page.locator("[data-foundation=rang][open]").waitFor();
  assert.match(page.url(), /#\/fogalmak\/alapok\/rang$/);
  await page.locator("input[type=search]").fill("matrixszorzas");
  assert.equal(await page.locator("[data-foundation=matrixszorzat]").count(), 1);
  assert.equal(await page.locator("[data-foundation=fenyegetes-kockazat]").count(), 0);
  await page.context().close();

  const desktop = await open();
  await go(desktop, "lecke/E3.2");
  if (content.meta.hasSource) await desktop.getByRole("button", { name: "Egyszerűen", exact: true }).click();
  const term = desktop.locator(".prose span[data-found=rang]").first();
  const dialog = desktop.getByRole("dialog", { name: "Rang és lineáris függetlenség" });
  await term.hover();
  await dialog.waitFor();
  await desktop.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await term.focus();
  await dialog.waitFor();
  await desktop.keyboard.press("Enter");
  await desktop.waitForFunction(() => document.activeElement?.textContent === "Részletes magyarázat");
  await desktop.keyboard.press("Enter");
  await desktop.locator("[data-foundation=rang][open]").waitFor();
  await desktop.context().close();
});

await step("Ábrák: az egyedi minimum, a minimumvölgy, a cellák és a döntési küszöb számszerűen", async () => {
  const page = await open({ viewport: { width: 360, height: 760 }, hasTouch: true });
  await go(page, "lecke/E3.2");
  const panel = page.locator("[data-visual-panel]");
  const choose = (id) => panel.locator(`[data-visual-choice=${id}]`).tap();
  const number = async (attr) => Number(await panel.locator(`[${attr}]`).getAttribute(attr));
  await panel.getByRole("button", { name: "Ugrás a minimumhoz" }).tap();
  assert.equal(await number("data-fit-loss"), 1.5);
  await choose("egy-minimum-vagy-volgy");
  assert.equal(await number("data-rank"), 2);
  assert.ok(await number("data-rank-loss") > 0.25);
  await panel.getByRole("button", { name: "Súlyok: 2 és 0" }).tap();
  assert.equal(await number("data-rank-loss"), 0.25);
  await panel.getByRole("slider", { name: /Második oszlop/ }).press("End");
  assert.equal(await number("data-rank"), 1);
  await panel.getByRole("button", { name: "Súlyok: 1 és 1" }).tap();
  assert.equal(await number("data-rank-loss"), 0.25);
  await choose("matrix-sor-oszlop");
  assert.equal(await number("data-matrix-cell"), 7);
  await panel.getByRole("button", { name: "Eredmény: 2. sor, 2. oszlop (15)" }).tap();
  assert.equal(await number("data-matrix-cell"), 15);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await go(page, "lecke/E6.1");
  await choose("kapcsolat-es-korrelacio");
  await panel.getByRole("checkbox", { name: "Mutasd az U alakú kapcsolatot" }).check();
  assert.equal(await number("data-correlation"), 0);
  await go(page, "lecke/E6.2");
  assert.ok(Math.abs((await number("data-tail")) - 4.55) < 0.01);
  await go(page, "lecke/E3.6");
  const p = await number("data-sigmoid");
  assert.equal(await panel.locator("[data-positive=true]").count(), 1);
  await panel.getByRole("slider", { name: "Döntési küszöb" }).press("End");
  assert.equal(await panel.locator("[data-positive=false]").count(), 1);
  assert.equal(await number("data-sigmoid"), p);
  await go(page, "lecke/E4.5");
  assert.equal(await number("data-hinge"), 0);
  await panel.getByRole("slider", { name: "A döntési határ helye" }).press("End");
  assert.ok(await number("data-hinge") > 0);
  await page.context().close();
});

await step("az összes választható ábra elfér telefonon sötét módban is", async () => {
  const page = await open({ viewport: { width: 360, height: 760 }, colorScheme: "dark" });
  for (const v of content.visuals) {
    await go(page, `lecke/${v.subs[0]}`);
    const button = page.locator(`[data-visual-choice=${v.id}]`);
    if (await button.count()) await button.click();
    const view = page.locator(`[data-visual=${v.id}]`);
    await view.waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, v.id);
    assert.equal(await view.locator("svg[role=img]:not([aria-labelledby])").count(), 0, v.id);
  }
  await page.context().close();
});

await step("haladás mentése fájlba, majd betöltése másik böngészőbe", async () => {
  const a = await open();
  await go(a, "lecke/G1.1");
  await a.locator("button", { hasText: /^\s*Gyenge/ }).click();
  await go(a, "beallitasok");
  const [dl] = await Promise.all([a.waitForEvent("download"), a.click("text=Haladás mentése fájlba")]);
  const path = await dl.path();
  const b = await open();
  b.on("dialog", (d) => d.accept());
  await go(b, "beallitasok");
  await b.setInputFiles("input[type=file]", { name: "h.json", mimeType: "application/json", buffer: readFileSync(path) });
  await b.waitForSelector("text=A haladás betöltve.");
  assert.equal((await stored(b)).topics.find((t) => t.id === "G1").subtopics[0].status, "red");
  await b.setInputFiles("input[type=file]", { name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await b.waitForSelector("text=Nem sikerült betölteni");
  assert.equal((await stored(b)).topics.find((t) => t.id === "G1").subtopics[0].status, "red");
});

await browser.close();
if (problems.length) {
  console.error(`\n${problems.length} hiba:\n${[...new Set(problems)].slice(0, 40).join("\n")}`);
  process.exit(1);
}
console.log(`\nMinden rendben: ${pages.length + topics.length + games.length + lessons.length} oldal, 3 szélesség.`);
