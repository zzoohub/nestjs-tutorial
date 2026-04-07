/**
 * ========================================
 * 루트 모듈 (Root Module)
 * ========================================
 *
 * NestJS에서 모듈은 관련된 기능을 묶는 단위입니다.
 * AppModule은 전체 앱의 루트 역할을 하며, 다른 모듈들을 imports로 가져옵니다.
 *
 * @Module 데코레이터의 속성:
 *   - imports:     다른 모듈을 가져옵니다 (해당 모듈이 export한 것을 사용 가능)
 *   - controllers: 이 모듈에 속한 컨트롤러
 *   - providers:   이 모듈에 속한 서비스 (DI 컨테이너에 등록)
 *   - exports:     다른 모듈에서 사용할 수 있도록 내보내는 프로바이더
 */

import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ClassSerializerInterceptor } from '@nestjs/common';

// ─── 기능 모듈 ─────────────────────────────
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PostsModule } from './posts/posts.module';
import { HealthModule } from './health/health.module';
import { NotificationsModule } from './notifications/notifications.module';
import { MailModule } from './mail/mail.module';
import { FilesModule } from './files/files.module';
import { ChatModule } from './chat/chat.module';

// ─── 공통 ─────────────────────────────
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { CacheService } from './common/interceptors/cache.interceptor';
import { AppConfigProvider, DateServiceProvider } from './common/providers/custom-providers';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import configuration from './config/configuration';

@Module({
  imports: [
    // ─── 인프라 모듈 ─────────────────────────────

    // ConfigModule - .env 파일과 환경변수를 관리합니다
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    // TypeOrmModule - 데이터베이스 연결
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'better-sqlite3',
        database: config.get('database.path', './data.db'),
        autoLoadEntities: true,
        // [#21 수정] 프로덕션에서는 synchronize 비활성화 + 마이그레이션 사용
        synchronize: config.get('nodeEnv') !== 'production',
      }),
    }),

    // EventEmitterModule - 이벤트 기반 통신
    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: '.',
    }),

    // ScheduleModule - 크론잡, 인터벌, 타임아웃
    ScheduleModule.forRoot(),

    // ThrottlerModule - Rate Limiting
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ttl: 60_000, limit: 30 },
      ],
    }),

    // CacheModule - 인메모리 캐시
    CacheModule.register({
      isGlobal: true,
      ttl: 30_000,
      max: 100,
    }),

    // ─── 기능 모듈 ─────────────────────────────

    AuthModule,           // JWT 인증 (회원가입, 로그인, 토큰 갱신)
    UsersModule,          // 사용자 CRUD
    PostsModule,          // 게시글 CRUD
    HealthModule,         // 헬스 체크 (@nestjs/terminus)
    NotificationsModule,  // 이벤트 리스너 (알림)
    MailModule,           // 이메일 발송 (@nestjs-modules/mailer)
    FilesModule,          // 파일 업로드/다운로드 (multer)
    ChatModule,           // WebSocket 실시간 채팅 (Socket.IO)
  ],

  providers: [
    // 커스텀 프로바이더 (useFactory, useValue 패턴)
    AppConfigProvider,
    DateServiceProvider,
    CacheService,

    /**
     * 글로벌 가드 — JwtAuthGuard (프로덕션 패턴)
     *
     * APP_GUARD로 등록하면 모든 엔드포인트에 JWT 인증이 적용됩니다.
     * @Public() 데코레이터가 붙은 엔드포인트만 인증을 건너뜁니다.
     *
     * 여러 APP_GUARD를 등록하면 순서대로 실행됩니다:
     *   1) ThrottlerGuard → Rate Limiting 체크
     *   2) JwtAuthGuard   → JWT 토큰 검증
     */
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },

    // ClassSerializerInterceptor — @Exclude, @Expose, @Transform 동작
    {
      provide: APP_INTERCEPTOR,
      useClass: ClassSerializerInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes('*path');
  }
}
