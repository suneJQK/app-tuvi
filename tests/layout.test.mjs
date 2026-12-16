// Kiểm tra quy tắc CSS cho bàn số điện thoại, bổ sung cho kiểm thử trình duyệt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

test("bàn số điện thoại vừa khít màn hình và thu nhỏ chữ để hạn chế xuống dòng", () => {
  const css = readFileSync(new URL("../web/css/app.css", import.meta.url), "utf8");
  const dom = new JSDOM(`<style>${css}</style>`);
  const sheet = dom.window.document.styleSheets[0];
  const media = [...sheet.cssRules].find((rule) => rule.conditionText === "(max-width: 720px)");
  assert.ok(media, "phải có bố cục dành cho màn hình hẹp");
  const get = (selector) => [...media.cssRules].find((rule) => rule.selectorText === selector)?.style;
  assert.match(get(".board").getPropertyValue("min-width"), /^0(?:px)?$/);
  assert.equal(get(".board").getPropertyValue("width"), "100%");
  assert.equal(get(".board .sc-name").getPropertyValue("white-space"), "nowrap");
  assert.equal(get(".board .sc-name").getPropertyValue("text-overflow"), "clip");
  assert.match(get(".board .sc, .board .sc-chinh, .board .sc-empty").getPropertyValue("font-size"), /clamp\(4\.6px, 1\.3vw, 6\.2px\)/);
  assert.match(get(".board .cell").getPropertyValue("min-height"), /clamp\(132px, 40vw, 165px\)/);
  assert.match(get(".board").getPropertyValue("grid-template-columns"), /^repeat\(4, minmax\(0(?:px)?, 1fr\)\)$/);
  assert.equal(get(".board-wrap").getPropertyValue("height"), "auto");
  assert.equal(get(".board .cell").getPropertyValue("overflow"), "visible");
  assert.equal(get(".board .c-name").getPropertyValue("white-space"), "nowrap");
  assert.equal(get(".board .c-name").getPropertyValue("text-overflow"), "ellipsis");
  assert.equal(get(".board .cell-top").getPropertyValue("grid-template-columns"), "minmax(0px, 1fr) minmax(0px, auto) auto");
  assert.equal(get(".board .cell-foot2 .f-dv").getPropertyValue("max-width"), "100%");
  dom.window.close();
});

test("ô cung chia 5 dòng cố định: đầu ô, nhãn, sao, lưu, chân ô", () => {
  const css = readFileSync(new URL("../web/css/app.css", import.meta.url), "utf8");
  const dom = new JSDOM(`<style>${css}</style>`);
  const rules = [...dom.window.document.styleSheets[0].cssRules];
  const rulesFor = (sel) => rules.filter((rule) => rule.selectorText === sel);
  const cell = rulesFor(".cell").at(-1).style;
  assert.equal(cell.getPropertyValue("display"), "grid");
  assert.match(cell.getPropertyValue("grid-template-rows"),
    /^auto auto minmax\(0(?:px)?, 1fr\) auto auto$/, "5 dòng: đầu ô · nhãn · sao (giãn) · lưu · chân ô");
  for (const sel of [".cell-tags", ".cell-luu"]) {
    const rule = rulesFor(sel).at(-1)?.style;
    assert.ok(rule, `${sel} phải có quy tắc CSS`);
    assert.match(rule.getPropertyValue("min-height"), /^\d/, `${sel} luôn giữ chỗ khi trống`);
  }
  const foot = rulesFor(".cell-foot2").at(-1).style;
  assert.equal(foot.getPropertyValue("grid-template-columns"), "1fr auto 1fr");
  dom.window.close();
});
