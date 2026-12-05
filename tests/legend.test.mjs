// Kiểm tra màu thực tế trong stylesheet, không chỉ các class trong HTML.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { renderBoardLegend, renderSummaryCenter } from "../web/js/render.js";

test("chú thích ngũ hành trong và dưới bàn số khớp màu chữ sao", () => {
  const css = readFileSync(new URL("../web/css/app.css", import.meta.url), "utf8");
  const result = { summary: {}, birth: {}, chart: {}, han: {}, van: {} };
  const names = ["kim", "moc", "thuy", "hoa", "tho"];
  const stars = names.map((name) => `<span class="el-${name}">sao</span>`).join("");
  const dom = new JSDOM(`<style>${css}</style><div class="board">${stars}${renderSummaryCenter(result)}</div>${renderBoardLegend()}`);
  const { document, getComputedStyle } = dom.window;
  const colors = [];
  for (const name of names) {
    const star = document.querySelector(`.board > .el-${name}`);
    const inside = document.querySelector(`.ci-legend .sq.el-${name}`);
    const outside = document.querySelector(`.board-legend .sq.el-${name}`);
    const starColor = getComputedStyle(star).color;
    assert.equal(getComputedStyle(inside).backgroundColor, starColor, `màu ${name} trong bàn số`);
    assert.equal(getComputedStyle(outside).backgroundColor, starColor, `màu ${name} dưới bàn số`);
    colors.push(starColor);
  }
  assert.equal(new Set(colors).size, 5, "năm hành phải có năm màu phân biệt");
  dom.window.close();
});
