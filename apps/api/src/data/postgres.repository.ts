import { Inject, Injectable } from "@nestjs/common";
import { type DbHandle, getFixtureDetail, getPredictionHistory, listFixtures } from "@tawaqo3/db";
import { DB } from "./db.provider";
import type { FixtureFilter, FixturesRepository } from "./repositories";

@Injectable()
export class PostgresFixturesRepository implements FixturesRepository {
  constructor(@Inject(DB) private readonly handle: DbHandle) {}

  list(filter: FixtureFilter) {
    return listFixtures(this.handle.db, filter);
  }

  findById(id: string) {
    return getFixtureDetail(this.handle.db, id);
  }

  history(id: string) {
    return getPredictionHistory(this.handle.db, id);
  }
}
