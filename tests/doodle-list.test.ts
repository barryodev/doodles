import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { findDoodleFolders } from "../doodle-folders";
import { sortNewestFirst, type Doodle } from "../doodles/doodle-list";

const publishedDoodles: Doodle[] = JSON.parse(readFileSync("public/doodles.json", "utf8"));

test("the newest doodle comes first", () => {
  const january = { folder: "january", title: "January", madeOn: "2027-01-09" };
  const march = { folder: "march", title: "March", madeOn: "2027-03-01" };

  expect(sortNewestFirst([january, march])).toEqual([march, january]);
});

test("every doodle folder is listed in doodles.json, and nothing else is", () => {
  const listedFolders = publishedDoodles.map((doodle) => doodle.folder);

  expect(listedFolders.toSorted()).toEqual(findDoodleFolders().toSorted());
});

test("every listed doodle has a title and a date", () => {
  for (const doodle of publishedDoodles) {
    expect(doodle.title).not.toBe("");
    expect(doodle.madeOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
});
