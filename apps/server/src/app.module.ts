import { Module } from "@nestjs/common";
import { InfrastructureModule } from "./core/infrastructure.module.js";
import { createAppLoggerModule } from "./core/logger/logger.module.js";
import { FeatureFlagsModule } from "./core/feature-flags/feature-flags.module.js";
import { EventsModule } from "./modules/events/events.module.js";
import { GamesModule } from "./modules/games/games.module.js";
import { HealthModule } from "./core/health/health.module.js";
import { MetricsModule } from "./core/metrics/metrics.module.js";
import { OutboxModule } from "./core/outbox/outbox.module.js";
import { SecurityModule } from "./core/security/security.module.js";
import { MailModule } from "./core/mail/mail.module.js";
import { AdminModule } from "./modules/admin/admin.module.js";
import { AiModule } from "./modules/ai/ai.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { ChatModule } from "./modules/chat/chat.module.js";
import { CinemaModule } from "./modules/cinema/cinema.module.js";
import { ContactModule } from "./modules/contact/contact.module.js";
import { ForumModule } from "./modules/forum/forum.module.js";
import { LearnModule } from "./modules/learn/learn.module.js";
import { MarketModule } from "./modules/market/market.module.js";
import { MatchesModule } from "./modules/matches/matches.module.js";
import { MediaModule } from "./modules/media/media.module.js";
import { ModerationModule } from "./modules/moderation/moderation.module.js";
import { NewsModule } from "./modules/news/news.module.js";
import { NewsletterModule } from "./modules/news/newsletter.module.js";
import { NotificationsModule } from "./modules/notifications/notifications.module.js";
import { PollsModule } from "./modules/polls/polls.module.js";
import { ProfilesModule } from "./modules/profiles/profiles.module.js";
import { PushModule } from "./modules/push/push.module.js";
import { SozlukModule } from "./modules/sozluk/sozluk.module.js";
import { ReputationModule } from "./modules/reputation/reputation.module.js";

@Module({
  imports: [
    createAppLoggerModule("api"),
    InfrastructureModule,
    FeatureFlagsModule,
    HealthModule,
    MetricsModule,
    OutboxModule,
    SecurityModule,
    MailModule,
    AuthModule,
    ContactModule,
    ProfilesModule,
    MediaModule,
    ForumModule,
    NotificationsModule,
    ReputationModule,
    ModerationModule,
    AdminModule,
    ChatModule,
    NewsModule,
    NewsletterModule,
    SozlukModule,
    PollsModule,
    GamesModule,
    MatchesModule,
    LearnModule,
    EventsModule,
    MarketModule,
    CinemaModule,
    AiModule,
    PushModule,
  ],
})
export class AppModule {}
