import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { FixtureDetailSchema, FixturesResponseSchema, PredictionHistorySchema } from "@tawaqo3/contracts";
import request from "supertest";
import type * as AppModuleFile from "../src/app.module";
import { configureApp } from "../src/setup";

// Runs only when TEST_DATABASE_URL points at a migrated + seeded database:
//   createdb tawaqo3_test, then DATABASE_URL=<that url> pnpm db:migrate && pnpm db:seed
//   TEST_DATABASE_URL=postgres://tawaqo3:tawaqo3@localhost:5433/tawaqo3_test pnpm --filter api test
const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

suite("API /api/v1 (postgres)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    delete process.env.REDIS_URL;
    process.env.DATA_SOURCE = "postgres";
    process.env.DATABASE_URL = url;
    // Import after setting env: ConfigModule reads process.env when the module is first loaded
    const { AppModule } = require("../src/app.module") as typeof AppModuleFile;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    process.env.DATA_SOURCE = "samples";
  });

  const get = (path: string) => request(app.getHttpServer()).get(`/api/v1${path}`);

  it("reports the database as up", async () => {
    const res = await get("/health").expect(200);
    expect(res.body).toMatchObject({ status: "ok", dataSource: "postgres", database: "up" });
  });

  it("serves seeded fixtures with their latest prediction", async () => {
    const body = FixturesResponseSchema.parse((await get("/fixtures?from=2026-11-28&to=2026-11-29").expect(200)).body);
    expect(body.fixtures).toHaveLength(7);
    expect(body.fixtures.every((f) => f.prediction?.version === 2)).toBe(true);
    // Database ids are UUIDs (sample ids look like "f-1404")
    expect(body.fixtures.every((f) => /^[0-9a-f-]{36}$/.test(f.id))).toBe(true);
  });

  it("builds fixture detail from snapshots, absences and past meetings", async () => {
    const list = FixturesResponseSchema.parse((await get("/fixtures?from=2026-11-28&to=2026-11-29").expect(200)).body);
    const ars = list.fixtures.find((f) => f.home.shortName === "ARS")!;
    const detail = FixtureDetailSchema.parse((await get(`/fixtures/${ars.id}`).expect(200)).body);
    expect(detail.h2h).toEqual({ homeWins: 2, draws: 2, awayWins: 1 });
    expect(detail.form.home).toEqual(["W", "W", "D", "W", "L"]);
    expect(detail.absences.map((a) => a.importance)).toEqual(["regular", "rotation"]);
    expect(detail.steps).toEqual({ outcome: "home", model: 0.51, afterContext: 0.48, final: 0.48 });
    expect(detail.explanation?.summary.ar).toBeTruthy();

    const history = PredictionHistorySchema.parse((await get(`/fixtures/${ars.id}/predictions`).expect(200)).body);
    expect(history.versions.map((v) => v.cutoff)).toEqual(["T-1h", "T-24h"]);
  });

  it("404s for an unknown fixture id", async () => {
    await get("/fixtures/00000000-0000-0000-0000-000000000000").expect(404);
    await get("/fixtures/f-1404").expect(404); // not a UUID: must be 404, not a database error
    await get("/fixtures/f-1404/predictions").expect(404);
  });
});
