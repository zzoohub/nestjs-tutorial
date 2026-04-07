/**
 * ========================================
 * WebSocket 채팅 모듈
 * ========================================
 *
 * ChatGateway에서 JWT 검증을 수행하기 위해
 * AuthModule에서 JwtModule을 사용합니다.
 *
 * Socket.IO vs ws (raw WebSocket):
 *   - Socket.IO: 자동 재연결, Room, Namespace, 폴링 폴백
 *   - ws: 가볍고 빠름, WebSocket 표준만 지원
 *
 * 프로덕션 (멀티 인스턴스):
 *   - Redis Adapter로 Socket.IO 인스턴스 간 메시지 동기화
 */

import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ChatGateway } from './chat.gateway';

@Module({
  imports: [
    // ChatGateway에서 JWT 검증을 위해 JwtModule 직접 등록
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.secret'),
      }),
    }),
  ],
  providers: [ChatGateway],
})
export class ChatModule {}
