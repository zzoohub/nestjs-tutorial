/**
 * ========================================
 * WebSocket Gateway (실시간 양방향 통신)
 * ========================================
 *
 * @nestjs/websockets + Socket.IO를 사용한 실시간 채팅 게이트웨이입니다.
 *
 * WebSocket vs SSE:
 *   - WebSocket: 양방향 (클라이언트 ↔ 서버), TCP 기반
 *   - SSE: 단방향 (서버 → 클라이언트), HTTP 기반
 *
 * Gateway 라이프사이클:
 *   - OnGatewayInit: afterInit() — 게이트웨이 초기화 후
 *   - OnGatewayConnection: handleConnection() — 클라이언트 연결 시
 *   - OnGatewayDisconnect: handleDisconnect() — 클라이언트 연결 해제 시
 *
 * [#8 수정] handleConnection에서 JWT 검증을 수행합니다.
 * 인증되지 않은 클라이언트는 즉시 연결이 해제됩니다.
 */

import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../auth/auth.service';

interface ChatMessage {
  room: string;
  message: string;
}

interface JoinRoomPayload {
  room: string;
}

// 인증된 사용자 정보
interface AuthenticatedUser {
  id: number;
  email: string;
  role: string;
}

// WebSocket은 일반 HTTP CORS와 달리 브라우저의 SameSite 쿠키 정책이 적용되지 않는다.
// 따라서 Origin 검증이 Cross-Site WebSocket Hijacking(CSWSH) 방지의 유일한 수단이다.
// origin: '*'는 어떤 사이트에서든 인증된 사용자의 WebSocket 연결을 생성할 수 있게 만든다.
// 프로덕션에서는 CORS_ORIGINS 환경변수로 허용 도메인을 명시해야 한다.
@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: process.env.NODE_ENV === 'production'
      ? (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean)
      : true,
  },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  // 인증된 사용자 추적 (socketId → 서버에서 검증된 사용자 정보)
  private connectedUsers = new Map<string, AuthenticatedUser>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  afterInit() {
    this.logger.log('WebSocket 게이트웨이 초기화 완료');
  }

  /**
   * [#8 수정] 클라이언트 연결 시 JWT 토큰을 검증합니다.
   *
   * 클라이언트에서:
   *   const socket = io('/chat', { auth: { token: 'Bearer xxx' } });
   *
   * 토큰이 없거나 유효하지 않으면 즉시 연결을 해제합니다.
   * 사용자 identity는 서버에서 토큰으로 결정하며,
   * 클라이언트가 제공하는 username은 사용하지 않습니다.
   */
  handleConnection(client: Socket) {
    try {
      const authHeader =
        client.handshake.auth?.token ??
        client.handshake.headers?.authorization;

      if (!authHeader) {
        this.logger.warn(`인증 없는 WebSocket 연결 거부: ${client.id}`);
        client.disconnect();
        return;
      }

      const token = String(authHeader).replace('Bearer ', '');
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>('jwt.secret'),
      });

      // 서버에서 검증된 사용자 정보 저장 (클라이언트 제공 username이 아닌!)
      this.connectedUsers.set(client.id, {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      });

      this.logger.log(`클라이언트 연결 (인증됨): ${client.id} - ${payload.email}`);
    } catch {
      this.logger.warn(`유효하지 않은 토큰으로 WebSocket 연결 거부: ${client.id}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const user = this.connectedUsers.get(client.id);
    this.connectedUsers.delete(client.id);
    this.logger.log(`클라이언트 연결 해제: ${client.id} (${user?.email ?? 'unknown'})`);
  }

  @SubscribeMessage('joinRoom')
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomPayload,
  ) {
    const user = this.connectedUsers.get(client.id);
    if (!user) return;

    const { room } = payload;
    client.join(room);

    client.to(room).emit('newMessage', {
      sender: 'System',
      message: `${user.email}님이 입장했습니다.`,
      room,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`${user.email}이 ${room} 방에 입장`);
    return { event: 'joinedRoom', data: { room } };
  }

  @SubscribeMessage('sendMessage')
  handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ChatMessage,
  ) {
    // 사용자 identity는 서버에서 결정 (클라이언트 조작 불가)
    const user = this.connectedUsers.get(client.id);
    if (!user) return;

    const { room, message } = payload;

    const messageData = {
      senderId: user.id,
      senderEmail: user.email,
      message,
      room,
      timestamp: new Date().toISOString(),
    };

    this.server.to(room).emit('newMessage', messageData);
    return { event: 'messageSent', data: messageData };
  }

  @SubscribeMessage('leaveRoom')
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { room: string },
  ) {
    const user = this.connectedUsers.get(client.id);
    if (!user) return;

    const { room } = payload;
    client.leave(room);

    client.to(room).emit('newMessage', {
      sender: 'System',
      message: `${user.email}님이 퇴장했습니다.`,
      room,
      timestamp: new Date().toISOString(),
    });

    return { event: 'leftRoom', data: { room } };
  }
}
