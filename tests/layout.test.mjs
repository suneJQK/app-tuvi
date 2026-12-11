// Kiểm tra quy tắc CSS cho bàn số điện thoại, bổ sung cho kiểm thử trình duyệt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

test("bàn số điện thoại không ép chiều rộng và không cắt tên cung", () => {
  const css = readFileSync(new URL("../web/css/app.css", import.meta.url), "utf8");
  const dom = new JSDOM(`<style>${css}</style>`);
  const sheet = dom.window.document.styleSheets[0];
  const media = [...sheet.cssRules].find((rule) => rule.conditionText === "(max-width: 720px)");
  assert.ok(media, "phải có bố cục dành cho màn hình hẹp");
  const get = (selector) => [...media.cssRules].find((rule) => rule.selectorText === selector)?.style;
  assert.match(get(".board").getPropertyValue("min-width"), /^0(?:px)?$/);
  assert.match(get(".board").getPropertyValue("grid-template-columns"), /^repeat\(4, minmax\(0(?:px)?, 1fr\)\)$/);
  assert.equal(get(".board-wrap").getPropertyValue("height"), "auto");
  assert.equal(get(".board .cell").getPropertyValue("overflow"), "visible");
  assert.equal(get(".board .c-name").getPropertyValue("white-space"), "normal");
  assert.equal(get(".board .c-name").getPropertyValue("text-overflow"), "clip");
  assert.equal(get(".board .cell-foot2 .f-dv").getPropertyValue("max-width"), "100%");
  dom.window.close();
});
