import assert from "node:assert/strict";
import test from "node:test";

import { getNextCarouselIndex } from "../src/utils/loginCarousel.ts";

test("getNextCarouselIndex advances within the carousel", () => {
  assert.equal(getNextCarouselIndex(0, 3), 1);
  assert.equal(getNextCarouselIndex(1, 3), 2);
});

test("getNextCarouselIndex wraps to the first slide", () => {
  assert.equal(getNextCarouselIndex(2, 3), 0);
});

test("getNextCarouselIndex stays at zero for empty input", () => {
  assert.equal(getNextCarouselIndex(0, 0), 0);
});
