import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Logger } from "@nestjs/common";
import type { Server, Socket } from "socket.io";

/**
 * Phase 0 realtime skeleton. Authentication of the handshake, origin checks,
 * room authorisation and rate limits arrive in Phase 5 together with the
 * notification fan-out.
 */
@WebSocketGateway({
  path: "/ws/socket.io",
  cors: {
    origin: process.env.APP_URL ?? "http://localhost:3000",
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket): void {
    this.logger.log(`Socket connected: ${client.id}`);
    client.emit("server:ready", { time: new Date().toISOString() });
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Socket disconnected: ${client.id}`);
  }

  @SubscribeMessage("ping")
  handlePing(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): { event: string; data: unknown } {
    return {
      event: "pong",
      data: {
        clientId: client.id,
        echo: body ?? null,
        time: new Date().toISOString(),
      },
    };
  }
}
