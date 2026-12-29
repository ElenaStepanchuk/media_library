import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "./checked-app.ts";

// The `afterEach` of the checked app fails this test on a violation.
describe("the checked app", () => {
  it("accepts the documentation routes, which are not described", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
  });

  it("accepts broken JSON where no 400 is described", async () => {
    const res = await request(app).post("/auth/logout").type("json").send("{");

    expect(res.status).toBe(400);
  });

  it("accepts a body that is too large", async () => {
    const res = await request(app)
      .post("/media")
      .send({ title: "a".repeat(200_000) });

    expect(res.status).toBe(413);
  });

  it("accepts an unsupported character set", async () => {
    const res = await request(app)
      .post("/media")
      .set("Content-Type", "application/json; charset=latin1")
      .send("{}");

    expect(res.status).toBe(415);
  });

  it("accepts 401 for an unknown route under /media", async () => {
    const res = await request(app).put("/media/1");

    expect(res.status).toBe(401);
  });
});
