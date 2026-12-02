import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { ValkeyContainer, type StartedValkeyContainer } from "@testcontainers/valkey";
import { Test } from "@nestjs/testing";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../../src/app.module.js";

describe("API health with real dependencies", () => {
  let postgres: StartedPostgreSqlContainer;
  let valkey: StartedValkeyContainer;
  let app: NestFastifyApplication;

  beforeAll(async () => {
    postgres = await new PostgreSqlContainer("postgres:18-alpine")
      .withDatabase("netmekan_test")
      .withUsername("netmekan")
      .withPassword("netmekan")
      .start();

    valkey = await new ValkeyContainer("valkey/valkey:8-alpine").start();

    process.env.DATABASE_URL = postgres.getConnectionUri();
    process.env.VALKEY_URL = valkey.getConnectionUrl();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await valkey?.stop();
    await postgres?.stop();
  });

  it("answers liveness without touching dependencies", async () => {
    const response = await app.inject({ method: "GET", url: "/healthz" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: "ok", service: "api" });
  });

  it("answers readiness after connecting to Postgres and Valkey", async () => {
    const response = await app.inject({ method: "GET", url: "/readyz" });
    expect(response.statusCode).toBe(200);

    const body = response.json();
    expect(body.status).toBe("ready");
    expect(body.checks.database.status).toBe("up");
    expect(body.checks.valkey.status).toBe("up");
  });
});
