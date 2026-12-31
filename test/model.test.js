import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { predict, reasons } from "../web/model.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const model = read("../web/model.json");
const applications = read("./expected.json");

test("the website gives the same answers as Python", () => {
  assert.ok(applications.length > 15);
  for (const { chance, ...application } of applications) {
    assert.ok(Math.abs(predict(application, model) - chance) < 0.0001, JSON.stringify(application));
  }
});

test("the reasons add up to the whole difference from an average application", () => {
  const odds = (chance) => Math.log(chance / (1 - chance));
  const average = Object.entries(model.weights).reduce((sum, [name, weight]) => sum + weight * model.averages[name], model.intercept);
  for (const application of applications) {
    const pushes = reasons(application, model).reduce((sum, { push }) => sum + push, 0);
    assert.ok(Math.abs(average + pushes - odds(predict(application, model))) < 1e-9);
  }
});

test("a bad credit history is the strongest reason", () => {
  assert.equal(reasons({ ...applications[0], credit: "bad" }, model)[0].field, "credit");
});
