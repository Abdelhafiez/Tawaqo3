import { Controller, Get, Inject, NotFoundException, Param, Query } from "@nestjs/common";
import { FixtureDetailSchema, FixturesResponseSchema, PredictionHistorySchema } from "@tawaqo3/contracts";
import { createZodDto, ZodSerializerDto } from "nestjs-zod";
import { z } from "zod";
import { FIXTURES_REPOSITORY, type FixturesRepository } from "../data/repositories";

const FixturesQuerySchema = z
  .object({
    league: z.string().min(1).max(32).default("epl"),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { message: "`from` must be on or before `to`", path: ["from"] });

class FixturesQueryDto extends createZodDto(FixturesQuerySchema) {}

const IdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

@Controller("fixtures")
export class FixturesController {
  constructor(@Inject(FIXTURES_REPOSITORY) private readonly fixtures: FixturesRepository) {}

  @Get()
  @ZodSerializerDto(FixturesResponseSchema)
  list(@Query() query: FixturesQueryDto) {
    return this.fixtures.list(query);
  }

  @Get(":id")
  @ZodSerializerDto(FixtureDetailSchema)
  async detail(@Param("id") id: string) {
    const fixture = IdSchema.safeParse(id).success ? await this.fixtures.findById(id) : null;
    if (!fixture) throw new NotFoundException(`Fixture ${id} not found`);
    return fixture;
  }

  @Get(":id/predictions")
  @ZodSerializerDto(PredictionHistorySchema)
  async history(@Param("id") id: string) {
    const history = IdSchema.safeParse(id).success ? await this.fixtures.history(id) : null;
    if (!history) throw new NotFoundException(`No predictions for fixture ${id}`);
    return history;
  }
}
