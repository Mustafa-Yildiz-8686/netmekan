import { Module } from "@nestjs/common";
import { createAppLoggerModule } from "../core/logger/logger.module.js";
import { InfrastructureModule } from "../core/infrastructure.module.js";
import { HealthModule } from "../core/health/health.module.js";
import { SessionService } from "../modules/auth/session.service.js";
import { CinemaModule } from "../modules/cinema/cinema.module.js";
import { MatchesModule } from "../modules/matches/matches.module.js";
import { RealtimeGateway } from "./realtime.gateway.js";

@Module({
  imports: [
    createAppLoggerModule("realtime"),
    InfrastructureModule,
    HealthModule,
    MatchesModule,
    CinemaModule,
  ],
  providers: [RealtimeGateway, SessionService],
})
export class RealtimeModule {}
