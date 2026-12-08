import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Emitter } from "@socket.io/redis-emitter";
import { Redis } from "ioredis";
import { AppConfigService } from "../config/app-config.service.js";

/**
 * Publishes Socket.IO events from the API/worker through Redis. The realtime
 * processes use the Redis adapter, so a user connected to any instance receives
 * the event. Rooms are `user:{id}`, `thread:{id}` and `presence`.
 */
@Injectable()
export class RealtimePublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RealtimePublisher.name);
  private connection?: Redis;
  private emitter?: Emitter;

  constructor(private readonly config: AppConfigService) {}

  onModuleInit(): void {
    try {
      this.connection = new Redis(this.config.valkeyUrl, {
        enableOfflineQueue: true,
        maxRetriesPerRequest: null,
      });
      this.emitter = new Emitter(this.connection);
    } catch (error: unknown) {
      this.logger.warn(
        `Realtime publisher unavailable: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }

  toUser(userId: string, event: string, payload: unknown): void {
    try {
      this.emitter?.to(`user:${userId}`).emit(event, payload);
    } catch {
      // Realtime is best-effort; the notification row is already committed.
    }
  }

  toThread(threadId: string, event: string, payload: unknown): void {
    try {
      this.emitter?.to(`thread:${threadId}`).emit(event, payload);
    } catch {
      // Best effort.
    }
  }

  toConversation(conversationId: string, event: string, payload: unknown): void {
    try {
      this.emitter?.to(`conversation:${conversationId}`).emit(event, payload);
    } catch {
      // Best effort.
    }
  }

  toAll(event: string, payload: unknown): void {
    try {
      this.emitter?.emit(event, payload);
    } catch {
      // Best effort.
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.emitter = undefined;
    if (this.connection) await this.connection.quit().catch(() => undefined);
  }
}
