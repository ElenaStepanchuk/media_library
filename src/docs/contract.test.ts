import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db/prisma.ts";
import { app, notReturned } from "./checked-app.ts";

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();
});

describe("the API and its description", () => {
  it("returns every described status and response field", async () => {
    const credentials = {
      email: "user@example.com",
      password: "password123",
    };
    const anonymous = request(app);
    const agent = request.agent(app);

    await agent.post("/auth/register").send(credentials).expect(201);
    await anonymous.post("/auth/register").send(credentials).expect(409);
    await anonymous.post("/auth/register").send({}).expect(400);
    await anonymous.post("/auth/login").send(credentials).expect(200);
    await anonymous.post("/auth/login").send({}).expect(400);
    await anonymous
      .post("/auth/login")
      .send({ ...credentials, password: "wrong-password" })
      .expect(401);
    await agent.get("/auth/me").expect(200);
    await anonymous.get("/auth/me").expect(401);

    const created = await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 })
      .expect(201);
    const { id } = created.body as { id: number };
    await agent.post("/media").send({}).expect(400);
    await anonymous.post("/media").send({}).expect(401);

    await agent.get("/media").expect(200);
    await agent.get("/media?page=0").expect(400);
    await anonymous.get("/media").expect(401);

    await agent.get(`/media/${id}`).expect(200);
    await agent.get("/media/abc").expect(400);
    await anonymous.get(`/media/${id}`).expect(401);
    await agent.get("/media/999999").expect(404);

    await agent.patch(`/media/${id}`).send({ title: "Emma" }).expect(200);
    await agent.patch(`/media/${id}`).send({}).expect(400);
    await anonymous.patch(`/media/${id}`).send({}).expect(401);
    await agent.patch("/media/999999").send({ title: "Emma" }).expect(404);

    await agent.delete("/media/abc").expect(400);
    await anonymous.delete(`/media/${id}`).expect(401);
    await agent.delete(`/media/${id}`).expect(204);
    await agent.delete(`/media/${id}`).expect(404);

    await agent.post("/auth/logout").expect(204);

    expect(notReturned()).toEqual([]);
  });
});
