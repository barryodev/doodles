import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { findDoodleFolders } from "../doodle-folders";
import { findNeighbours, sortNewestFirst, type Doodle } from "../doodles/doodle-list";

const publishedDoodles: Doodle[] = JSON.parse(readFileSync("public/doodles.json", "utf8"));

const first = { name: "001-First", madeOn: "2027-01-09" };
const second = { name: "002-Second", madeOn: "2027-01-09" };
const third = { name: "003-Third", madeOn: "2027-03-01" };

test("the highest number comes first", () => {
  expect(sortNewestFirst([first, third, second])).toEqual([third, second, first]);
});

test("a doodle in the middle links to the ones on either side", () => {
  expect(findNeighbours([first, second, third], "002-Second")).toEqual({ previous: first, next: third });
});

test("the first doodle's previous link loops round to the last", () => {
  expect(findNeighbours([first, second, third], "001-First")).toEqual({ previous: third, next: second });
});

test("the last doodle's next link loops round to the first", () => {
  expect(findNeighbours([first, second, third], "003-Third")).toEqual({ previous: second, next: first });
});

test("the only doodle has no neighbours", () => {
  expect(findNeighbours([first], "001-First")).toBeNull();
});

test("every doodle folder is listed in doodles.json, and nothing else is", () => {
  const listedNames = publishedDoodles.map((doodle) => doodle.name);

  expect(listedNames.toSorted()).toEqual(findDoodleFolders().toSorted());
});

test("every listed doodle has a numbered name and a date", () => {
  for (const doodle of publishedDoodles) {
    expect(doodle.name).toMatch(/^\d{3}-([A-Z][a-z0-9]*)+$/);
    expect(doodle.madeOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
});

test("doodle numbers count up from 1 with no gaps or repeats", () => {
  const numbers = publishedDoodles.map((doodle) => Number(doodle.name.slice(0, 3)));
  const expectedNumbers = publishedDoodles.map((_, position) => position + 1);

  expect(numbers.toSorted((lower, higher) => lower - higher)).toEqual(expectedNumbers);
});
