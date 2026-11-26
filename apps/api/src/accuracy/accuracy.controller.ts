import { Controller, Get, Inject, NotFoundException, Query } from "@nestjs/common";
import { AccuracyResponseSchema } from "@tawaqo3/contracts";
import { createZodDto, ZodSerializerDto } from "nestjs-zod";
import { z } from "zod";
import { ACCURACY_REPOSITORY, type AccuracyRepository } from "../data/repositories";

class AccuracyQueryDto extends createZodDto(
  z.object({
    league: z.string().min(1).max(32).default("epl"),
    season: z.string().regex(/^\d{4}\/\d{2}$/, "season looks like 2026/27").optional(),
  }),
) {}

@Controller("accuracy")
export class AccuracyController {
  constructor(@Inject(ACCURACY_REPOSITORY) private readonly accuracy: AccuracyRepository) {}

  @Get()
  @ZodSerializerDto(AccuracyResponseSchema)
  async get(@Query() { league, season }: AccuracyQueryDto) {
    const data = await this.accuracy.get(league, season);
    if (!data) throw new NotFoundException(`No accuracy data for ${league}${season ? ` ${season}` : ""}`);
    return data;
  }
}
