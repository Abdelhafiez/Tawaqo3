import { Injectable } from "@nestjs/common";
import {
  sampleAccuracy, sampleFixtureDetail, sampleFixtures, samplePredictionHistory,
} from "@tawaqo3/contracts/samples";
import type { AccuracyRepository, FixtureFilter, FixturesRepository } from "./repositories";

/** Serves the shared sample payloads (SAMPLE DATA, not real predictions). */
@Injectable()
export class SamplesFixturesRepository implements FixturesRepository {
  async list({ league, from, to }: FixtureFilter) {
    const fixtures = sampleFixtures.fixtures.filter((f) => {
      const day = f.kickoffAt.slice(0, 10);
      return f.leagueId === league && (!from || day >= from) && (!to || day <= to);
    });
    return { fixtures };
  }

  async findById(id: string) {
    return sampleFixtureDetail(id);
  }

  async history(id: string) {
    return samplePredictionHistory(id);
  }
}

@Injectable()
export class SamplesAccuracyRepository implements AccuracyRepository {
  async get(league: string, season?: string) {
    const { summary } = sampleAccuracy;
    if (summary.leagueId !== league || (season && summary.season !== season)) return null;
    return sampleAccuracy;
  }
}
