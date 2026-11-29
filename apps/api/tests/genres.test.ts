import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  genreResponseSchema,
  genresResponseSchema,
  tagsResponseSchema,
} from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { prisma } from "../src/database/prisma";
import { PREDEFINED_GENRES } from "../src/database/seedGenres";
import { ORIGIN, asUser, createTitle, ensureGenres, registerAgent, resetUsers } from "./helpers";

beforeAll(ensureGenres);
beforeEach(resetUsers);
afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

describe("GET /genres", () => {
  it("lists the predefined genres and the caller's own custom ones, never another user's", async () => {
    const me = await registerAgent();
    const other = await registerAgent();
    await asUser(me).post("/genres", { name: "Cozy" });
    await asUser(other).post("/genres", { name: "Secret" });

    const res = await asUser(me).get("/genres");

    expect(res.status).toBe(200);
    const genres = genresResponseSchema.parse(res.body).data.genres;
    const names = genres.map((g) => g.name);
    for (const name of PREDEFINED_GENRES) expect(names).toContain(name);
    expect(names).toContain("Cozy");
    expect(names).not.toContain("Secret");
    expect(genres.find((g) => g.name === "Action")?.isCustom).toBe(false);
    expect(genres.find((g) => g.name === "Cozy")?.isCustom).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain("ownerId");
  });
});

describe("POST /genres", () => {
  it("creates a custom genre and tidies the name", async () => {
    const me = await registerAgent();

    const res = await asUser(me).post("/genres", { name: "  Cyber   Punk " });

    expect(res.status).toBe(201);
    expect(genreResponseSchema.parse(res.body).data.genre).toMatchObject({
      name: "Cyber Punk",
      isCustom: true,
    });
  });

  it("refuses a name that already exists, ignoring case (predefined or own)", async () => {
    const me = await registerAgent();
    await asUser(me).post("/genres", { name: "Cozy" });

    for (const name of ["action", "ACTION", "cozy", " Cozy "]) {
      const res = await asUser(me).post("/genres", { name });
      expect(res.status, name).toBe(409);
      expect(res.body.error.code).toBe("CONFLICT");
      expect(res.body.error.details).toEqual([
        { path: "name", message: "That genre already exists." },
      ]);
    }
  });

  it("lets two users have a custom genre with the same name", async () => {
    const a = await registerAgent();
    const b = await registerAgent();

    expect((await asUser(a).post("/genres", { name: "Cozy" })).status).toBe(201);
    expect((await asUser(b).post("/genres", { name: "Cozy" })).status).toBe(201);
  });

  it.each([
    ["an empty name", { name: "" }],
    ["a blank name", { name: "   " }],
    ["a 41-character name", { name: "x".repeat(41) }],
    ["an unknown field", { name: "Fine", ownerId: null }],
    ["no body fields", {}],
  ])("rejects %s", async (_label, body) => {
    const me = await registerAgent();

    const res = await asUser(me).post("/genres", body);

    expect(res.status).toBe(400);
  });

  it("needs the CSRF token", async () => {
    const me = await registerAgent();

    const res = await me.agent.post("/api/v1/genres").set("Origin", ORIGIN).send({ name: "Cozy" });

    expect(res.status).toBe(403);
  });

  it("is refused for anonymous visitors", async () => {
    const res = await request(createApp())
      .post("/api/v1/genres")
      .set("Origin", ORIGIN)
      .send({ name: "Cozy" });

    expect(res.status).toBe(401);
  });
});

describe("GET /tags", () => {
  it("lists only the caller's tags with how many titles use each", async () => {
    const me = await registerAgent();
    const other = await registerAgent();
    await createTitle(me, { tagNames: ["rewatch", "classic"] });
    await createTitle(me, { tagNames: ["rewatch"] });
    await createTitle(other, { tagNames: ["not mine"] });

    const res = await asUser(me).get("/tags");

    expect(res.status).toBe(200);
    const tags = tagsResponseSchema.parse(res.body).data.tags;
    expect(tags.map((t) => [t.name, t.usageCount])).toEqual([
      ["classic", 1],
      ["rewatch", 2],
    ]);
  });

  it("reuses one tag for names that differ only in case or spacing", async () => {
    const me = await registerAgent();
    await createTitle(me, { tagNames: ["Slow  Burn"] });
    await createTitle(me, { tagNames: ["slow burn"] });

    const tags = tagsResponseSchema.parse((await asUser(me).get("/tags")).body).data.tags;

    expect(tags).toHaveLength(1);
    expect(tags[0]).toMatchObject({ name: "Slow Burn", usageCount: 2 }); // first spelling wins, spaces collapsed
  });
});
