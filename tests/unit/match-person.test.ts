import { expect, it } from "vitest";

import { matchPerson, toDisplayName } from "@/core/resolution/match-person";

const person = (displayName: string, aliases: string[] = []) => ({
  id: displayName,
  displayName,
  aliases,
});
const rahul = person("Rahul");
const sharma = person("Rahul Sharma");
const verma = person("Rahul Verma");

it("finds the only Rahul by first name", () => {
  expect(matchPerson("rahul", [sharma, person("Priya")])).toEqual({
    status: "found",
    person: sharma,
  });
});

it("asks when two people match", () => {
  expect(matchPerson("Rahul", [sharma, verma]).status).toBe("ambiguous");
});

it("asks before merging a fuller name into a shorter one", () => {
  expect(matchPerson("Rahul Sharma", [rahul]).status).toBe("ambiguous");
});

it("remembers a confirmed alias", () => {
  const known = person("Rahul", ["Rahul Sharma"]);
  expect(matchPerson("Rahul Sharma", [known]).status).toBe("found");
});

it("doesn't match part of a word", () => {
  expect(matchPerson("Ram", [person("Ramesh")]).status).toBe("unknown");
});

it("tidies names for display", () => {
  expect(toDisplayName("rahul  sharma")).toBe("Rahul Sharma");
  expect(toDisplayName("McDonald")).toBe("McDonald");
});
