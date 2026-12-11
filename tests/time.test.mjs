import { test } from "node:test";
import assert from "node:assert/strict";
import { currentHourBranch } from "../web/js/time.js";

test("canh giờ theo đồng hồ địa phương đổi đúng các mốc hai giờ", () => {
  for (let h = 0; h < 24; h++) {
    const expected = h === 23 || h === 0 ? 1 : Math.floor((h + 1) / 2) + 1;
    for (const minute of [0, 59]) assert.equal(currentHourBranch(new Date(2026, 1, 1, h, minute)), expected);
  }
});
