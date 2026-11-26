import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  AccuracyResponseSchema, FixtureDetailSchema, FixturesResponseSchema, PredictionHistorySchema,
} from "@tawaqo3/contracts";
import request from "supertest";
import type * as AppModuleFile from "../src/app.module";
import { configureApp } from "../src/setup";

describe("API /api/v1 (samples)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    delete process.env.REDIS_URL;
    process.env.DATA_SOURCE = "samples";
    // Import after setting env: ConfigModule reads process.env when the module is first loaded
    const { AppModule } = require("../src/app.module") as typeof AppModuleFile;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  const get = (path: string) => request(app.getHttpServer()).get(`/api/v1${path}`);

  it("reports health", async () => {
    const res = await get("/health").expect(200);
    expect(res.body).toEqual({ status: "ok", dataSource: "samples", database: "disabled", redis: "disabled" });
  });

  it("lists fixtures matching the contract", async () => {
    const res = await get("/fixtures?league=epl").expect(200);
    const body = FixturesResponseSchema.parse(res.body);
    expect(body.fixtures.length).toBeGreaterThan(0);
  });

  it("filters fixtures by date", async () => {
    const res = await get("/fixtures?from=2026-11-29&to=2026-11-29").expect(200);
    const days = FixturesResponseSchema.parse(res.body).fixtures.map((f) => f.kickoffAt.slice(0, 10));
    expect(new Set(days)).toEqual(new Set(["2026-11-29"]));
  });

  it("rejects bad queries with 400", async () => {
    await get("/fixtures?from=yesterday").expect(400);
    await get("/fixtures?from=2026-12-01&to=2026-11-01").expect(400);
    await get("/accuracy?season=2026").expect(400);
  });

  it("returns fixture detail and history", async () => {
    const detail = FixtureDetailSchema.parse((await get("/fixtures/f-1404").expect(200)).body);
    expect(detail.home.name).toBe("Arsenal");
    const history = PredictionHistorySchema.parse((await get("/fixtures/f-1404/predictions").expect(200)).body);
    expect(history.versions[0].cutoff).toBe("T-1h");
  });

  it("404s for unknown fixtures", async () => {
    await get("/fixtures/does-not-exist").expect(404);
    await get("/fixtures/does-not-exist/predictions").expect(404);
  });

  it("returns accuracy matching the contract", async () => {
    const body = AccuracyResponseSchema.parse((await get("/accuracy?league=epl").expect(200)).body);
    expect(body.summary.settled).toBe(128);
    await get("/accuracy?league=laliga").expect(404);
  });
});
