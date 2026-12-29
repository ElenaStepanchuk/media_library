import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db/prisma.ts";
import { app } from "../docs/checked-app.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 400 for an id with broken percent encoding", async () => {
    const res = await agent.get("/media/%E0%A4%A");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.path");
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });

  describe("filtered by type", () => {
    // Created in this order, so the last one is the newest.
    const items = [
      { title: "Book four", type: "book", status: "completed", rating: 4 },
      { title: "Book five", type: "book", status: "completed", rating: 5 },
      { title: "Book planned", type: "book", status: "planned" },
      { title: "Movie", type: "movie", status: "completed", rating: 3 },
      { title: "Series", type: "series", status: "in_progress" },
    ];
    const books = ["Book planned", "Book five", "Book four"];

    beforeEach(async () => {
      for (const item of items) {
        await agent.post("/media").send(item);
      }
    });

    async function titles(query: string): Promise<string[]> {
      const res = await agent.get(`/media?${query}`);
      expect(res.status).toBe(200);
      const body = res.body as { items: { title: string }[] };
      return body.items.map((item) => item.title);
    }

    it.each([
      ["book", books],
      ["movie", ["Movie"]],
      ["series", ["Series"]],
      ["game", []],
      ["Movie", ["Movie"]],
      ["MOVIE", ["Movie"]],
    ])(
      "returns only the matching items for type=%s",
      async (type, expected) => {
        expect(await titles(`type=${type}`)).toEqual(expected);
      },
    );

    it("returns every type without type", async () => {
      expect(await titles("")).toEqual(
        items.map((item) => item.title).reverse(),
      );
    });

    it("combines with status", async () => {
      expect(await titles("type=book&status=completed")).toEqual([
        "Book five",
        "Book four",
      ]);
    });

    it.each([
      ["asc", ["Book four", "Book five", "Book planned"]],
      ["desc", ["Book five", "Book four", "Book planned"]],
    ])("combines with sort=rating&order=%s", async (order, expected) => {
      expect(await titles(`type=book&sort=rating&order=${order}`)).toEqual(
        expected,
      );
    });

    it("counts only the matching items in the pages", async () => {
      const res = await agent.get("/media?type=book&page=2&perPage=2");

      expect(res.body).toMatchObject({
        items: [{ title: "Book four" }],
        totalItems: 3,
        totalPages: 2,
      });
    });

    it("ignores a misspelled parameter name", async () => {
      expect(await titles("tipe=movie")).toHaveLength(items.length);
    });

    it.each([
      "type=music",
      "type=",
      "type=book,movie",
      "type=book&type=movie",
      "type=book&type=book",
      "type=%20movie",
      // The Kelvin sign, which Unicode lowercasing turns into "k".
      "type=boo%E2%84%AA",
    ])("rejects ?%s", async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.type");
    });
  });

  describe("sorted by rating", () => {
    // Created in this order, so the last one is the newest.
    const items = [
      { title: "Old five", status: "completed", rating: 5 },
      { title: "One", status: "completed", rating: 1 },
      { title: "Unrated old", status: "completed" },
      { title: "Planned", status: "planned" },
      { title: "New five", status: "completed", rating: 5 },
      { title: "In progress", status: "in_progress" },
    ];
    const unrated = ["In progress", "Planned", "Unrated old"];
    const highestFirst = ["New five", "Old five", "One", ...unrated];
    const lowestFirst = ["One", "New five", "Old five", ...unrated];
    const newestFirst = items.map((item) => item.title).reverse();

    beforeEach(async () => {
      for (const item of items) {
        await agent.post("/media").send({ ...item, type: "book" });
      }
    });

    async function titles(query: string): Promise<string[]> {
      const res = await agent.get(`/media?${query}`);
      expect(res.status).toBe(200);
      const body = res.body as { items: { title: string }[] };
      return body.items.map((item) => item.title);
    }

    it("puts the highest ratings first and unrated items last", async () => {
      expect(await titles("sort=rating&order=desc")).toEqual(highestFirst);
    });

    it("puts the lowest ratings first and unrated items last", async () => {
      expect(await titles("sort=rating&order=asc")).toEqual(lowestFirst);
    });

    it("sorts from the highest rating without order", async () => {
      expect(await titles("sort=rating")).toEqual(highestFirst);
    });

    it("orders equal ratings by creation date, not by the order added", async () => {
      await prisma.mediaItem.updateMany({
        where: { title: { in: ["Old five", "Unrated old"] } },
        data: { createdAt: new Date("2100-01-01T00:00:00Z") },
      });

      expect(await titles("sort=rating")).toEqual([
        "Old five",
        "New five",
        "One",
        "Unrated old",
        "In progress",
        "Planned",
      ]);
    });

    it("puts the item added later first when creation times match", async () => {
      await prisma.mediaItem.updateMany({
        data: { createdAt: new Date("2026-01-01T00:00:00Z") },
      });

      expect(await titles("sort=rating")).toEqual(highestFirst);
    });

    it("keeps the order across pages and counts unrated items", async () => {
      const res = await agent.get("/media?sort=rating&page=2&perPage=2");

      expect(res.body).toMatchObject({
        items: [{ title: "One" }, { title: "In progress" }],
        totalItems: 6,
        totalPages: 3,
      });
    });

    it.each([
      ["planned", ["Planned"]],
      ["in_progress", ["In progress"]],
      ["completed", ["One", "New five", "Old five", "Unrated old"]],
    ])("combines with status=%s", async (status, expected) => {
      expect(await titles(`sort=rating&order=asc&status=${status}`)).toEqual(
        expected,
      );
    });

    it("ignores order without sort", async () => {
      expect(await titles("order=asc")).toEqual(newestFirst);
    });

    it("ignores an unknown parameter name", async () => {
      expect(await titles("sorting=rating")).toEqual(newestFirst);
    });

    it.each([
      ["sort", "sort=ratng"],
      ["sort", "sort="],
      ["sort", "sort=rating&sort=rating"],
      ["order", "sort=rating&order=up"],
      ["order", "order=up"],
      ["order", "sort=rating&order="],
      ["order", "sort=rating&order=asc&order=desc"],
    ])("rejects an invalid %s in ?%s", async (field, query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty(`errors.${field}`);
    });
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
