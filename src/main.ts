/**
 * ========================================
 * NestJS 애플리케이션 진입점 (Entry Point)
 * ========================================
 *
 * 요청 처리 순서 (Request Lifecycle):
 *   클라이언트 요청
 *     → Helmet (보안 헤더)
 *     → Middleware (로깅, 인증 토큰 파싱 등)
 *     → Guard (Rate Limiting → JWT 인증)
 *     → Interceptor (요청 전처리 + 직렬화)
 *     → Pipe (데이터 변환/검증)
 *     → Controller (요청 처리)
 *     → Service (비즈니스 로직)
 *     → Interceptor (응답 후처리)
 *     → Exception Filter (에러 처리)
 *     → 클라이언트 응답
 */

import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AppLoggerService } from './common/logger/app-logger.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new AppLoggerService(),
  });

  const configService = app.get(ConfigService);
  const isProduction = configService.get('isProduction', false);

  // Helmet — 보안 HTTP 헤더를 자동으로 설정한다:
  //   X-Content-Type-Options: nosniff → 브라우저의 MIME 스니핑 차단 (MIME confusion 공격 방지)
  //   X-Frame-Options: SAMEORIGIN → 다른 사이트에서 iframe으로 삽입 불가 (클릭재킹 방지)
  //   Strict-Transport-Security → HTTPS만 허용, HTTP 다운그레이드 방지
  //   Content-Security-Policy → 스크립트/스타일 로드 출처 제한 (XSS 완화)
  app.use(helmet());

  app.setGlobalPrefix('api');

  // API 버저닝
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // 글로벌 파이프 — DTO 유효성 검증 (Mass Assignment 공격 방지의 핵심)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,            // DTO에 없는 필드는 자동으로 제거 (Mass Assignment 방지)
      forbidNonWhitelisted: true, // DTO에 없는 필드가 오면 400 에러 반환
      //   whitelist만 있으면 조용히 제거하므로 공격 시도를 인지하지 못할 수 있다
      //   forbidNonWhitelisted를 함께 쓰면 공격 시도를 즉시 탐지하고 거부한다
      transform: true,            // 타입 자동 변환 (예: 문자열 "123" → 숫자 123)
    }),
  );

  // 글로벌 예외 필터
  app.useGlobalFilters(new HttpExceptionFilter());

  // 글로벌 인터셉터
  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TransformInterceptor(),
  );

  // CORS (Cross-Origin Resource Sharing) 설정
  // credentials: true와 와일드카드 origin을 함께 사용하면
  // 어떤 사이트에서든 인증된 API 요청을 보낼 수 있어 CSRF와 동일한 위협이 된다.
  // 개발환경에서는 origin: true (요청 origin을 그대로 반사)를 허용하고,
  // 프로덕션에서는 CORS_ORIGINS 환경변수에 허용할 도메인을 명시해야 한다.
  app.enableCors({
    origin: isProduction
      ? (configService.get<string>('CORS_ORIGINS', '')).split(',').filter(Boolean)
      : true,
    credentials: true,
  });

  // Graceful Shutdown — OnApplicationShutdown 훅 활성화
  app.enableShutdownHooks();

  // [#14 수정] Swagger — 프로덕션에서는 비활성화
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('NestJS Tutorial API')
      .setDescription('NestJS 핵심 개념을 배우는 교육용 API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
  }

  const port = configService.get('port', 3000);
  await app.listen(port);

  console.log(`
  ============================================
    NestJS Tutorial Server Started!

    URL:     http://localhost:${port}/api
    ${!isProduction ? `Swagger: http://localhost:${port}/docs` : 'Swagger: disabled (production)'}
    Health:  http://localhost:${port}/api/v1/health
    ENV:     ${configService.get('nodeEnv')}
  ============================================
  `);
}

bootstrap();
